import pytest
from fastapi import HTTPException

from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.routers import clients as clients_router
from app.schemas.client import ClientCreate, ClientUpdate
from app.services.auth_service import get_password_hash


def create_user(db_session, name: str, email: str, password: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash(password),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def create_workspace_with_owner(db_session, owner: User) -> Workspace:
    workspace = Workspace(
        name=f"Workspace {owner.id}",
        slug=f"workspace-clients-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    owner_member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=owner.id,
        role=MemberRole.OWNER.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=owner.id,
    )
    db_session.add(owner_member)
    db_session.commit()
    return workspace


def add_member(db_session, workspace: Workspace, user: User, role: str):
    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=user.id,
        role=role,
        status=MemberStatus.ACTIVE.value,
        invited_by=workspace.owner_id,
    )
    db_session.add(member)
    db_session.commit()
    return member


def test_clients_crud_lifecycle(db_session):
    owner = create_user(db_session, "Owner", "owner-clients@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    created = clients_router.create_client(
        ClientCreate(
            name="Acme",
            company_name="Acme Ltda",
            email="contato@acme.com",
            phone="11999999999",
        ),
        db=db_session,
        current_user=owner,
        workspace_id=workspace.id,
    )
    assert created.workspace_id == workspace.id
    assert created.name == "Acme"

    listed = clients_router.list_clients(db=db_session, current_user=owner, workspace_id=workspace.id)
    assert len(listed) == 1
    assert listed[0].id == created.id

    updated = clients_router.update_client(
        created.id,
        ClientUpdate(notes="Cliente prioritário", document="12.345.678/0001-99"),
        db=db_session,
        current_user=owner,
    )
    assert updated.notes == "Cliente prioritário"
    assert updated.document == "12.345.678/0001-99"

    deleted = clients_router.delete_client(created.id, db=db_session, current_user=owner)
    assert deleted["message"] == "Cliente arquivado"
    assert clients_router.list_clients(db=db_session, current_user=owner, workspace_id=workspace.id) == []


def test_outsider_cannot_list_workspace_clients(db_session):
    owner = create_user(db_session, "Owner", "owner-clients-2@test.com", "password123")
    outsider = create_user(db_session, "Outsider", "outsider-clients@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    clients_router.create_client(
        ClientCreate(name="Beta Corp"),
        db=db_session,
        current_user=owner,
        workspace_id=workspace.id,
    )

    with pytest.raises(HTTPException) as exc:
        clients_router.list_clients(db=db_session, current_user=outsider, workspace_id=workspace.id)
    assert exc.value.status_code == 403


def test_member_can_create_but_cannot_delete_client(db_session):
    owner = create_user(db_session, "Owner", "owner-clients-3@test.com", "password123")
    member = create_user(db_session, "Member", "member-clients@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    created = clients_router.create_client(
        ClientCreate(name="Gamma Co"),
        db=db_session,
        current_user=member,
        workspace_id=workspace.id,
    )
    assert created.name == "Gamma Co"

    with pytest.raises(HTTPException) as exc:
        clients_router.delete_client(created.id, db=db_session, current_user=member)
    assert exc.value.status_code == 403
