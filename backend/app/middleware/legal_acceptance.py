from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import settings
from app.database import SessionLocal
from app.services.auth_service import get_current_user
from app.services.legal_document_service import get_acceptance_status


LEGAL_GATE_EXEMPT_PREFIXES = (
    "/api/v1/auth/",
    "/api/v1/legal/",
    "/api/v1/billing/webhooks/",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/health",
    "/metrics",
)


class LegalAcceptanceMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        path = scope.get("path", "")
        if not path.startswith("/api/v1/") or path.startswith(LEGAL_GATE_EXEMPT_PREFIXES):
            await self.app(scope, receive, send)
            return

        token = self._authentication_token(request)
        if not token:
            await self.app(scope, receive, send)
            return

        db = SessionLocal()
        try:
            user = get_current_user(db, token)
            if user:
                requires_acceptance, pending = get_acceptance_status(db, user)
                if requires_acceptance:
                    response = JSONResponse(
                        status_code=428,
                        content={
                            "detail": "Aceite dos documentos legais pendente",
                            "code": "legal_acceptance_required",
                            "pending_document_ids": [item.document_id for item in pending],
                        },
                    )
                    await response(scope, receive, send)
                    return
        finally:
            db.close()

        await self.app(scope, receive, send)

    @staticmethod
    def _authentication_token(request: Request) -> str | None:
        authorization = request.headers.get("Authorization", "")
        scheme, _, bearer_token = authorization.partition(" ")
        if scheme.lower() == "bearer" and bearer_token:
            return bearer_token

        header_token = request.headers.get("X-API-Key")
        if header_token:
            return header_token

        if settings.MCP_ALLOW_QUERY_TOKEN and request.url.path.startswith("/api/v1/mcp"):
            return request.query_params.get("api_key")

        return None
