from types import SimpleNamespace

import pytest

from app.middleware import legal_acceptance as middleware_module
from app.middleware.legal_acceptance import LegalAcceptanceMiddleware


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "headers",
    [
        [(b"authorization", b"Bearer valid-token")],
        [(b"x-api-key", b"valid-token")],
    ],
)
async def test_middleware_blocks_authenticated_request_with_pending_document(monkeypatch, headers):
    class FakeSession:
        def close(self):
            return None

    async def downstream_app(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    monkeypatch.setattr(middleware_module, "SessionLocal", FakeSession)
    monkeypatch.setattr(middleware_module, "get_current_user", lambda db, token: object())
    monkeypatch.setattr(
        middleware_module,
        "get_acceptance_status",
        lambda db, user: (True, [SimpleNamespace(document_id=7)]),
    )

    messages = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "https",
        "path": "/api/v1/tasks",
        "raw_path": b"/api/v1/tasks",
        "query_string": b"",
        "headers": headers,
        "client": ("127.0.0.1", 1234),
        "server": ("test", 443),
    }

    await LegalAcceptanceMiddleware(downstream_app)(scope, receive, send)

    start = next(message for message in messages if message["type"] == "http.response.start")
    assert start["status"] == 428
