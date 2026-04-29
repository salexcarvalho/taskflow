import pytest
import json
from fastapi import HTTPException

from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import workspaces as workspace_router
from app.schemas.workspace import WorkspaceSettingsUpdate, WorkspaceFavoriteCreate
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
        slug=f"workspace-settings-{owner.id}",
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


def test_workspace_settings_get_and_update(db_session):
    owner = create_user(db_session, "Owner", "owner-settings@test.com", "password123")
    owner.two_factor_enabled = True
    workspace = create_workspace_with_owner(db_session, owner)
    db_session.commit()

    before = workspace_router.get_workspace_settings(workspace.id, db_session, owner)
    assert before.workspace_id == workspace.id
    assert before.name == workspace.name
    assert before.branding_primary_color is None

    updated = workspace_router.update_workspace_settings(
        workspace.id,
        WorkspaceSettingsUpdate(
            name="TaskFlow Prime",
            branding_logo_url="data:image/png;base64,abc",
            branding_logo_light_url="data:image/png;base64,light",
            branding_logo_dark_url="data:image/png;base64,dark",
            branding_icon_url="data:image/png;base64,icon",
            branding_primary_color="#2563eb",
            theme_preference="dark",
            focus_timer_preferences='{"alert30": true, "alert60": true, "autoStart": false}',
            security_preferences='{"require_admin_2fa": true, "session_timeout_minutes": 60}',
        ),
        db_session,
        owner,
    )

    assert updated.name == "TaskFlow Prime"
    assert updated.branding_logo_url == "data:image/png;base64,abc"
    assert updated.branding_logo_light_url == "data:image/png;base64,light"
    assert updated.branding_logo_dark_url == "data:image/png;base64,dark"
    assert updated.branding_icon_url == "data:image/png;base64,icon"
    assert updated.branding_primary_color == "#2563eb"
    assert updated.theme_preference == "dark"
    saved_security = json.loads(updated.security_preferences)
    assert saved_security["require_admin_2fa"] is True
    assert saved_security["session_timeout_minutes"] == 60
    assert saved_security["external_api_enabled"] is False


def test_workspace_favorites_crud(db_session):
    owner = create_user(db_session, "Owner", "owner-favorites@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    created = workspace_router.create_workspace_favorite(
        workspace.id,
        WorkspaceFavoriteCreate(
            item_type="task",
            item_id=42,
            label="Fechar sprint",
            path="/tasks",
        ),
        db_session,
        owner,
    )

    assert created.item_type == "task"
    assert created.item_id == 42
    assert created.label == "Fechar sprint"

    listed = workspace_router.list_workspace_favorites(workspace.id, db_session, owner)
    assert len(listed) == 1
    assert listed[0].favorite_id == created.favorite_id

    workspace_router.delete_workspace_favorite(
        workspace.id,
        created.favorite_id,
        db_session,
        owner,
    )

    listed_after_delete = workspace_router.list_workspace_favorites(workspace.id, db_session, owner)
    assert listed_after_delete == []


def test_workspace_favorites_isolated_by_user(db_session):
    owner = create_user(db_session, "Owner", "owner-isolated@test.com", "password123")
    member = create_user(db_session, "Member", "member-isolated@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)

    workspace_router.create_workspace_favorite(
        workspace.id,
        WorkspaceFavoriteCreate(item_type="board", item_id=10, label="Board A", path="/board/10"),
        db_session,
        owner,
    )
    workspace_router.create_workspace_favorite(
        workspace.id,
        WorkspaceFavoriteCreate(item_type="board", item_id=11, label="Board B", path="/board/11"),
        db_session,
        member,
    )

    owner_list = workspace_router.list_workspace_favorites(workspace.id, db_session, owner)
    member_list = workspace_router.list_workspace_favorites(workspace.id, db_session, member)

    assert len(owner_list) == 1
    assert owner_list[0].item_id == 10
    assert len(member_list) == 1
    assert member_list[0].item_id == 11


def test_workspace_settings_requires_membership(db_session):
    owner = create_user(db_session, "Owner", "owner-sec@test.com", "password123")
    outsider = create_user(db_session, "Outsider", "outsider-sec@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    with pytest.raises(HTTPException) as exc:
        workspace_router.get_workspace_settings(workspace.id, db_session, outsider)

    assert exc.value.status_code == 403
