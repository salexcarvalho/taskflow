import pytest
from fastapi import HTTPException

from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import workspaces as workspace_router
from app.schemas.workspace import (
    InvitationCreate,
    MemberUpdateRequest,
    OwnershipTransferRequest,
    WorkspaceMemberStatus,
    WorkspaceRole,
)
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
        slug=f"workspace-policy-{owner.id}",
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
    db_session.refresh(member)
    return member


def test_admin_cannot_promote_member_to_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy1@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy1@test.com", "password123")
    member = create_user(db_session, "Member", "member-policy1@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    with pytest.raises(HTTPException) as exc:
        workspace_router.update_member(
            workspace.id,
            member.id,
            MemberUpdateRequest(role=WorkspaceRole.admin),
            db_session,
            admin,
        )

    assert exc.value.status_code == 403


def test_admin_cannot_remove_owner(db_session):
    owner = create_user(db_session, "Owner", "owner-policy2@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy2@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)

    with pytest.raises(HTTPException) as exc:
        workspace_router.remove_member(workspace.id, owner.id, db_session, admin)

    assert exc.value.status_code == 403


def test_owner_can_promote_member_to_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy3@test.com", "password123")
    member = create_user(db_session, "Member", "member-policy3@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    updated = workspace_router.update_member(
        workspace.id,
        member.id,
        MemberUpdateRequest(role=WorkspaceRole.admin),
        db_session,
        owner,
    )

    assert updated.role == MemberRole.ADMIN.value


def test_cannot_disable_last_owner_even_as_super_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy4@test.com", "password123")
    super_admin = create_user(
        db_session,
        "Super Admin",
        "super-policy4@test.com",
        "password123",
        role="super_admin",
    )
    workspace = create_workspace_with_owner(db_session, owner)

    with pytest.raises(HTTPException) as exc:
        workspace_router.update_member(
            workspace.id,
            owner.id,
            MemberUpdateRequest(status=WorkspaceMemberStatus.suspended),
            db_session,
            super_admin,
        )

    assert exc.value.status_code == 400


def test_manager_can_invite_member_but_not_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy5@test.com", "password123")
    manager = create_user(db_session, "Manager", "manager-policy5@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, manager, MemberRole.MANAGER.value)

    invite = workspace_router.create_invite(
        workspace.id,
        InvitationCreate(email="new-member@test.com", role=WorkspaceRole.member),
        db_session,
        manager,
    )
    assert invite.role == MemberRole.MEMBER.value

    with pytest.raises(HTTPException) as exc:
        workspace_router.create_invite(
            workspace.id,
            InvitationCreate(email="new-admin@test.com", role=WorkspaceRole.admin),
            db_session,
            manager,
        )

    assert exc.value.status_code == 403


def test_owner_can_transfer_ownership_and_keep_previous_owner_role(db_session):
    owner = create_user(db_session, "Owner", "owner-policy6@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy6@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)

    updated_new_owner = workspace_router.transfer_ownership(
        workspace.id,
        OwnershipTransferRequest(target_user_id=admin.id, previous_owner_role="manager"),
        db_session,
        owner,
    )

    db_session.refresh(workspace)
    old_owner_member = (
        db_session.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace.id,
            WorkspaceMember.user_id == owner.id,
        )
        .first()
    )

    assert updated_new_owner.user_id == admin.id
    assert updated_new_owner.role == MemberRole.OWNER.value
    assert workspace.owner_id == admin.id
    assert old_owner_member.role == MemberRole.MANAGER.value


def test_admin_cannot_transfer_ownership(db_session):
    owner = create_user(db_session, "Owner", "owner-policy7@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy7@test.com", "password123")
    member = create_user(db_session, "Member", "member-policy7@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    with pytest.raises(HTTPException) as exc:
        workspace_router.transfer_ownership(
            workspace.id,
            OwnershipTransferRequest(target_user_id=member.id, previous_owner_role="admin"),
            db_session,
            admin,
        )

    assert exc.value.status_code == 403
