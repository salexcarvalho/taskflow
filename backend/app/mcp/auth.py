"""
MCP authentication helpers.

Supports two authentication modes:
1. Bearer JWT (same token issued by /auth/login)
2. API key via X-API-Key header or ``api_key`` query param

The resolve_user() helper returns the authenticated User or raises
HTTPException(401) so it can be used as a FastAPI dependency.
"""

from fastapi import Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.services.auth_service import get_current_user


def resolve_user(
    authorization: str | None = Header(default=None),
    api_key: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user for an MCP request.

    Accepts:
    - ``Authorization: Bearer <jwt>``
    - ``?api_key=<jwt>`` query parameter (convenience for SSE clients)
    """
    token: str | None = None

    if authorization:
        parts = authorization.split(" ", 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            token = parts[1]

    if not token and api_key:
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
