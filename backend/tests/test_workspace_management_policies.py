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
    db_session.refresh(member)
    return member


def test_admin_can_promote_member_to_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy1@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy1@test.com", "password123")
    member = create_user(db_session, "Member", "member-policy1@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    updated = workspace_router.update_member(
        workspace.id,
        member.id,
        MemberUpdateRequest(role=WorkspaceRole.admin),
        db_session,
        admin,
    )

    assert updated.role == MemberRole.ADMIN.value


def test_admin_cannot_remove_last_admin(db_session):
    owner = create_user(db_session, "Owner", "owner-policy2@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy2@test.com", "password123", role="super_admin")
    workspace = create_workspace_with_owner(db_session, owner)

    with pytest.raises(HTTPException) as exc:
        workspace_router.remove_member(workspace.id, owner.id, db_session, admin)

    assert exc.value.status_code == 400


def test_workspace_admin_can_promote_member_to_admin(db_session):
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


def test_cannot_disable_last_admin_even_as_super_admin(db_session):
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


def test_admin_can_transfer_internal_workspace_responsibility(db_session):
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
    assert updated_new_owner.role == MemberRole.ADMIN.value
    assert workspace.owner_id == admin.id
    assert old_owner_member.role == MemberRole.MANAGER.value


def test_admin_can_transfer_internal_workspace_responsibility_to_member(db_session):
    owner = create_user(db_session, "Owner", "owner-policy7@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-policy7@test.com", "password123")
    member = create_user(db_session, "Member", "member-policy7@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, admin, MemberRole.ADMIN.value)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    updated = workspace_router.transfer_ownership(
        workspace.id,
        OwnershipTransferRequest(target_user_id=member.id, previous_owner_role="admin"),
        db_session,
        admin,
    )

    assert updated.user_id == member.id
    assert updated.role == MemberRole.ADMIN.value


def test_list_members_returns_avatar_url(db_session):
    owner = create_user(db_session, "Owner", "owner-policy8@test.com", "password123")
    teammate = create_user(db_session, "Teammate", "member-policy8@test.com", "password123")
    teammate.avatar_url = "data:image/png;base64,Zm9v"
    db_session.commit()

    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, teammate, MemberRole.MEMBER.value)

    members = workspace_router.list_members(workspace.id, db_session, owner)
    teammate_response = next(item for item in members if item.user_id == teammate.id)

    assert teammate_response.avatar_url == teammate.avatar_url


def test_list_members_returns_extended_user_fields(db_session):
    owner = create_user(db_session, "Owner", "owner-policy9@test.com", "password123")
    teammate = create_user(db_session, "Teammate", "member-policy9@test.com", "password123")
    teammate.cpf = "529.982.247-25"
    teammate.phone_primary = "(11) 99876-5432"
    teammate.phone_secondary = "(11) 3333-4444"
    teammate.address_zipcode = "01310-930"
    teammate.address_street = "Av. Paulista"
    teammate.address_number = "1000"
    teammate.address_complement = "Sala 10"
    teammate.address_district = "Bela Vista"
    teammate.address_city = "São Paulo"
    teammate.address_state = "SP"
    teammate.two_factor_enabled = True
    teammate.is_active = False
    db_session.commit()

    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, teammate, MemberRole.MEMBER.value)

    members = workspace_router.list_members(workspace.id, db_session, owner)
    teammate_response = next(item for item in members if item.user_id == teammate.id)

    assert teammate_response.cpf == teammate.cpf
    assert teammate_response.phone_primary == teammate.phone_primary
    assert teammate_response.phone_secondary == teammate.phone_secondary
    assert teammate_response.address_city == teammate.address_city
    assert teammate_response.address_state == teammate.address_state
    assert teammate_response.two_factor_enabled is True
    assert teammate_response.user_is_active is False


def test_update_member_updates_user_profile_fields(db_session):
    owner = create_user(db_session, "Owner", "owner-policy10@test.com", "password123")
    teammate = create_user(db_session, "Teammate", "member-policy10@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, teammate, MemberRole.MEMBER.value)

    updated = workspace_router.update_member(
        workspace.id,
        teammate.id,
        MemberUpdateRequest(
            name="Teammate Atualizado",
            email="member-policy10-updated@test.com",
            is_active=False,
            cpf="52998224725",
            phone_primary="11987654321",
            phone_secondary="1133334444",
            address_zipcode="01310930",
            address_street="Rua Nova",
            address_number="99",
            address_complement="Bloco B",
            address_district="Centro",
            address_city="São Paulo",
            address_state="sp",
            role=WorkspaceRole.manager,
        ),
        db_session,
        owner,
    )

    db_session.refresh(teammate)
    assert updated.role == MemberRole.MANAGER.value
    assert updated.user_name == "Teammate Atualizado"
    assert updated.user_email == "member-policy10-updated@test.com"
    assert updated.user_is_active is False
    assert updated.cpf == "529.982.247-25"
    assert updated.phone_primary == "(11) 987654321"
    assert updated.phone_secondary == "(11) 33334444"
    assert updated.address_zipcode == "01310-930"
    assert updated.address_state == "SP"
    assert teammate.name == "Teammate Atualizado"
    assert teammate.email == "member-policy10-updated@test.com"
    assert teammate.is_active is False
