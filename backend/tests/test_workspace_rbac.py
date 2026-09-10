import pytest
from fastapi import HTTPException

from app.routers import rbac as rbac_router
from app.schemas.rbac import RBACMatrixUpdateRequest, RBACRoleCreateRequest, RBACRoleRenameRequest
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.config import settings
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
        role=MemberRole.ADMIN.value,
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

    original = settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS
    settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS = False
    try:
        with pytest.raises(HTTPException) as exc:
            resolve_workspace_id(db_session, outsider_admin, workspace.id)
        assert exc.value.status_code == 403
    finally:
        settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS = original


def test_rbac_override_can_grant_member_board_delete(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac5@test.com", "password123")
    member_user = create_user(db_session, "Member", "member-rbac5@test.com", "password123")
    workspace = create_workspace(db_session, owner)
    add_member(db_session, workspace, member_user, MemberRole.MEMBER.value)

    response = rbac_router.update_matrix(
        RBACMatrixUpdateRequest(
            role="member",
            resource="board",
            action="delete",
            allowed=True,
        ),
        workspace.id,
        db_session,
        owner,
    )

    require_permission(db_session, member_user, workspace.id, resource="board", action="delete")
    assert "member" in response.permissions["board"]["delete"]
    assert response.source == "workspace_override"


def test_rbac_override_can_remove_manager_board_write(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac6@test.com", "password123")
    manager_user = create_user(db_session, "Manager", "manager-rbac6@test.com", "password123")
    workspace = create_workspace(db_session, owner)
    add_member(db_session, workspace, manager_user, MemberRole.MANAGER.value)

    rbac_router.update_matrix(
        RBACMatrixUpdateRequest(
            role="manager",
            resource="board",
            action="write",
            allowed=False,
        ),
        workspace.id,
        db_session,
        owner,
    )

    with pytest.raises(HTTPException) as exc:
        require_permission(db_session, manager_user, workspace.id, resource="board", action="write")
    assert exc.value.status_code == 403


def test_admin_can_cross_workspace_when_preview_flag_enabled(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac7@test.com", "password123")
    outsider_admin = create_user(
        db_session,
        "Preview Admin",
        "preview-admin-rbac@test.com",
        "password123",
        role="admin",
    )
    workspace = create_workspace(db_session, owner)

    original = settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS
    settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS = True
    try:
        resolved = resolve_workspace_id(db_session, outsider_admin, workspace.id)
        assert resolved == workspace.id
        assert require_permission(db_session, outsider_admin, workspace.id, resource="board", action="read") is None
    finally:
        settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS = original


def test_owner_role_is_not_a_valid_workspace_permission_role(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac8@test.com", "password123")
    admin_user = create_user(db_session, "Admin", "admin-rbac8@test.com", "password123")
    workspace = create_workspace(db_session, owner)
    add_member(db_session, workspace, admin_user, MemberRole.ADMIN.value)

    with pytest.raises(HTTPException) as exc:
        rbac_router.update_matrix(
            RBACMatrixUpdateRequest(
                role="owner",
                resource="board",
                action="delete",
                allowed=False,
            ),
            workspace.id,
            db_session,
            admin_user,
        )

    assert exc.value.status_code == 400


def test_admin_can_create_and_rename_custom_role(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac9@test.com", "password123")
    workspace = create_workspace(db_session, owner)

    created = rbac_router.create_role(
        RBACRoleCreateRequest(name="Observador Plus"),
        workspace.id,
        db_session,
        owner,
    )

    assert created.role == "observador_plus"
    assert created.label == "Observador Plus"

    matrix = rbac_router.get_matrix(workspace.id, db_session, owner)
    assert "observador_plus" in matrix.roles
    assert matrix.role_labels["observador_plus"] == "Observador Plus"

    renamed = rbac_router.rename_role(
        "observador_plus",
        RBACRoleRenameRequest(name="Observador Estratégico"),
        workspace.id,
        db_session,
        owner,
    )

    assert renamed.role == "observador_plus"
    assert renamed.label == "Observador Estratégico"

    updated_matrix = rbac_router.get_matrix(workspace.id, db_session, owner)
    assert updated_matrix.role_labels["observador_plus"] == "Observador Estratégico"


def test_update_matrix_rejects_removing_last_manager_of_workspace_members(db_session):
    owner = create_user(db_session, "Owner", "owner-rbac10@test.com", "password123")
    workspace = create_workspace(db_session, owner)

    with pytest.raises(HTTPException) as exc:
        rbac_router.update_matrix(
            RBACMatrixUpdateRequest(
                role="admin",
                resource="workspace_members",
                action="manage",
                allowed=False,
            ),
            workspace.id,
            db_session,
            owner,
        )

    assert exc.value.status_code == 400
    assert "workspace_members" in exc.value.detail
