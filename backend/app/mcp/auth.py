"""
MCP authentication helpers.

Supports three authentication modes:
1. Bearer JWT (same token issued by /auth/login)
2. API key via X-API-Key header
3. ``api_key`` query param when explicitly enabled

The resolve_user() helper returns the authenticated User or raises
HTTPException(401) so it can be used as a FastAPI dependency.
"""

from fastapi import Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.services.auth_service import get_current_user


def resolve_user(
    authorization: str | None = Header(default=None),
    x_api_key: str | None = Header(default=None),
    api_key: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user for an MCP request.

    Accepts:
    - ``Authorization: Bearer <jwt>``
    - ``X-API-Key: <jwt>``
    - ``?api_key=<jwt>`` only when ``MCP_ALLOW_QUERY_TOKEN=true``
    """
    token: str | None = None

    if authorization:
        parts = authorization.split(" ", 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            token = parts[1]

    if not token and x_api_key:
        token = x_api_key

    if not token and api_key and settings.MCP_ALLOW_QUERY_TOKEN:
        token = api_key

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticação não informado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_current_user(db, token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido ou expirado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user
