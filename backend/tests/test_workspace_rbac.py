import pytest
from fastapi import HTTPException

from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.services.auth_service import get_password_hash
from app.services.authorization_service import (
    require_permission,
    resolve_workspace_id,
)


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


def create_workspace(db_session, owner: User) -> Workspace:
    workspace = Workspace(
        name=f"Workspace {owner.id}",
        slug=f"workspace-{owner.id}",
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


def test_member_cannot_delete_board_resource(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac@test.com", "password123")
    member_user = create_user(db_session, "Member", "member-rbac@test.com", "password123")
    workspace = create_workspace(db_session, owner)
    add_member(db_session, workspace, member_user, MemberRole.MEMBER.value)

    with pytest.raises(HTTPException) as exc:
        require_permission(
            db_session,
            member_user,
            workspace.id,
            resource="board",
            action="delete",
        )
    assert exc.value.status_code == 403


def test_manager_can_write_board_resource(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac2@test.com", "password123")
    manager_user = create_user(db_session, "Manager", "manager-rbac@test.com", "password123")
    workspace = create_workspace(db_session, owner)
    add_member(db_session, workspace, manager_user, MemberRole.MANAGER.value)

    require_permission(
        db_session,
        manager_user,
        workspace.id,
        resource="board",
        action="write",
    )


def test_resolve_workspace_id_uses_active_membership(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac3@test.com", "password123")
    workspace = create_workspace(db_session, owner)

    resolved = resolve_workspace_id(db_session, owner, None)
    assert resolved == workspace.id


def test_global_admin_role_without_membership_cannot_cross_tenant(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac4@test.com", "password123")
    outsider_admin = create_user(
        db_session,
        "Global Admin",
        "global-admin-rbac@test.com",
        "password123",
        role="admin",
    )
    workspace = create_workspace(db_session, owner)

    with pytest.raises(HTTPException) as exc:
        resolve_workspace_id(db_session, outsider_admin, workspace.id)
    assert exc.value.status_code == 403
