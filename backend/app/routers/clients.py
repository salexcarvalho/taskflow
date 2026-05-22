from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.client import Client
from app.models.user import User
from app.schemas.client import ClientCreate, ClientResponse, ClientUpdate
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    resolve_workspace_id,
)
from app.services.plan_limit_service import require_active_subscription

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user_dep)]
WorkspaceQuery = Annotated[int | None, Query(ge=1)]

router = APIRouter(prefix="/clients", tags=["clients"])


def _get_client_or_404(db: Session, client_id: int) -> Client:
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cliente não encontrado",
        )
    return client


@router.get("", response_model=List[ClientResponse])
def list_clients(
    db: DbSession,
    current_user: CurrentUser,
    workspace_id: WorkspaceQuery = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "client", "read")

    clients = (
        db.query(Client)
        .filter(Client.workspace_id == resolved_workspace_id, Client.is_active.is_(True))
        .order_by(Client.name.asc())
        .all()
    )
    return clients


@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
def create_client(
    client_data: ClientCreate,
    db: DbSession,
    current_user: CurrentUser,
    workspace_id: WorkspaceQuery = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "client", "create")
    require_active_subscription(db, workspace_id=resolved_workspace_id)

    client = Client(workspace_id=resolved_workspace_id, **client_data.model_dump())
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@router.get("/{client_id}", response_model=ClientResponse)
def get_client(
    client_id: int,
    db: DbSession,
    current_user: CurrentUser,
):
    client = _get_client_or_404(db, client_id)
    require_permission(db, current_user, client.workspace_id, "client", "read")
    return client


@router.patch("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: int,
    client_data: ClientUpdate,
    db: DbSession,
    current_user: CurrentUser,
):
    client = _get_client_or_404(db, client_id)
    require_permission(db, current_user, client.workspace_id, "client", "write")

    for field, value in client_data.model_dump(exclude_unset=True).items():
        setattr(client, field, value)

    db.commit()
    db.refresh(client)
    return client


@router.delete("/{client_id}")
def delete_client(
    client_id: int,
    db: DbSession,
    current_user: CurrentUser,
):
    client = _get_client_or_404(db, client_id)
    require_permission(db, current_user, client.workspace_id, "client", "delete")

    client.is_active = False
    db.commit()
    return {"message": "Cliente arquivado"}
