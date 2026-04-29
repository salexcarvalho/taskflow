import pytest
import json
import time
from fastapi import HTTPException
from pydantic import ValidationError

from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.schemas.auth import LoginRequest
from app.schemas.task import TaskCreate
from app.services.auth_service import (
    authenticate,
    generate_totp_secret,
    get_password_hash,
    refresh_access_token,
    revoke_token,
    _totp_code,
)
from app.services.bootstrap_service import (
    DEFAULT_WORKSPACE_NAME,
    build_bootstrap_context,
    ensure_default_admin,
)
from app.services.authorization_service import require_board_access, require_task_access
from app.config import settings
from app.routers import auth as auth_router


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
        slug=f"workspace-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=owner.id,
        role=MemberRole.OWNER.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=owner.id,
    )
    db_session.add(member)
    db_session.commit()
    return workspace


def test_authenticate_refresh_and_revoke_flow(db_session):
    create_user(db_session, "User One", "user1@test.com", "password123")

    token_response = authenticate(
        db_session,
        LoginRequest(email="user1@test.com", password="password123"),
    )
    assert token_response is not None
    assert token_response.access_token
    assert token_response.refresh_token

    refreshed = refresh_access_token(db_session, token_response.refresh_token)
    assert refreshed is not None
    assert refreshed.refresh_token

    assert revoke_token(db_session, refreshed.refresh_token) is True
    assert refresh_access_token(db_session, refreshed.refresh_token) is None


def test_require_board_access_blocks_non_owner(db_session):
    owner = create_user(db_session, "Owner", "owner@test.com", "password123")
    other = create_user(db_session, "Other", "other@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    board = Board(
        name="Privado",
        description="desc",
        workspace_id=workspace.id,
        owner_id=owner.id,
    )
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)

    allowed = require_board_access(db_session, owner, board.id, write=True)
    assert allowed.id == board.id

    with pytest.raises(HTTPException) as exc:
        require_board_access(db_session, other, board.id, write=False)
    assert exc.value.status_code == 403


def test_require_task_access_blocks_non_owner(db_session):
    owner = create_user(db_session, "Owner", "task-owner@test.com", "password123")
    other = create_user(db_session, "Other", "task-other@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    board = Board(
        name="Board",
        description="desc",
        workspace_id=workspace.id,
        owner_id=owner.id,
    )
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)

    column = BoardColumn(board_id=board.id, name="A Fazer", position=0)
    db_session.add(column)
    db_session.commit()
    db_session.refresh(column)

    task = Task(
        title="Task privada",
        workspace_id=workspace.id,
        board_id=board.id,
        column_id=column.id,
        reporter_id=owner.id,
        priority="medium",
        status="open",
        position=0,
        tags=[],
    )
    db_session.add(task)
    db_session.commit()
    db_session.refresh(task)

    allowed = require_task_access(db_session, owner, task.id, write=True)
    assert allowed.id == task.id

    with pytest.raises(HTTPException) as exc:
        require_task_access(db_session, other, task.id, write=True)
    assert exc.value.status_code == 403


def test_task_schema_rejects_invalid_priority():
    with pytest.raises(ValidationError):
        TaskCreate(title="Tarefa", board_id=1, priority="invalid_priority")


def test_seed_admin_skips_when_disabled(db_session):
    settings.ENABLE_DEFAULT_ADMIN_SEED = False
    settings.DEFAULT_ADMIN_EMAIL = "owner@acme.com"
    settings.DEFAULT_ADMIN_PASSWORD = "Taskflow123!"

    result = ensure_default_admin(db_session)

    assert result.skipped is True
    assert db_session.query(User).count() == 0


def test_seed_admin_creates_user_workspace_and_bootstrap_context(db_session):
    settings.ENABLE_DEFAULT_ADMIN_SEED = True
    settings.DEFAULT_ADMIN_EMAIL = "owner@acme.com"
    settings.DEFAULT_ADMIN_PASSWORD = "Taskflow123!"

    result = ensure_default_admin(db_session)

    assert result.user_created is True
    assert result.workspace_created is True

    user = db_session.query(User).filter(User.email == settings.DEFAULT_ADMIN_EMAIL).first()
    assert user is not None
    assert user.role == "super_admin"

    bootstrap = build_bootstrap_context(db_session, user)
    assert bootstrap["has_active_workspace"] is True
    assert bootstrap["is_seeded_admin"] is True
    assert bootstrap["should_complete_onboarding"] is True
    assert bootstrap["active_workspace_id"] == result.workspace_id

    workspace = db_session.query(Workspace).filter(Workspace.id == result.workspace_id).first()
    assert workspace is not None
    assert workspace.name == DEFAULT_WORKSPACE_NAME


def test_seed_admin_promotes_legacy_admin_and_is_idempotent(db_session):
    settings.ENABLE_DEFAULT_ADMIN_SEED = True
    settings.DEFAULT_ADMIN_EMAIL = "legacy-admin@acme.com"
    settings.DEFAULT_ADMIN_PASSWORD = "Taskflow123!"

    legacy_admin = create_user(
        db_session,
        "Legacy Admin",
        settings.DEFAULT_ADMIN_EMAIL,
        settings.DEFAULT_ADMIN_PASSWORD,
        role="admin",
    )

    first = ensure_default_admin(db_session)
    second = ensure_default_admin(db_session)

    db_session.refresh(legacy_admin)
    assert legacy_admin.role == "super_admin"
    assert first.user_promoted is True
    assert second.workspace_created is False
    assert db_session.query(User).filter(User.email == settings.DEFAULT_ADMIN_EMAIL).count() == 1
    assert db_session.query(WorkspaceMember).filter(WorkspaceMember.user_id == legacy_admin.id).count() == 1


def test_seeded_admin_can_authenticate(db_session):
    settings.ENABLE_DEFAULT_ADMIN_SEED = True
    settings.DEFAULT_ADMIN_EMAIL = "seeded@acme.com"
    settings.DEFAULT_ADMIN_PASSWORD = "Taskflow123!"
    ensure_default_admin(db_session)

    token_response = authenticate(
        db_session,
        LoginRequest(
            email=settings.DEFAULT_ADMIN_EMAIL,
            password=settings.DEFAULT_ADMIN_PASSWORD,
        ),
    )

    assert token_response is not None
    assert token_response.access_token


def test_seed_admin_updates_password_for_existing_seed_user(db_session):
    settings.ENABLE_DEFAULT_ADMIN_SEED = True
    settings.DEFAULT_ADMIN_EMAIL = "seeded-existing@acme.com"
    settings.DEFAULT_ADMIN_PASSWORD = "Taskflow123!"

    create_user(
        db_session,
        "Seed Existing",
        settings.DEFAULT_ADMIN_EMAIL,
        "oldpass123",
        role="super_admin",
    )

    ensure_default_admin(db_session)

    old_password_login = authenticate(
        db_session,
        LoginRequest(
            email=settings.DEFAULT_ADMIN_EMAIL,
            password="oldpass123",
        ),
    )
    new_password_login = authenticate(
        db_session,
        LoginRequest(
            email=settings.DEFAULT_ADMIN_EMAIL,
            password=settings.DEFAULT_ADMIN_PASSWORD,
        ),
    )

    assert old_password_login is None
    assert new_password_login is not None
    assert new_password_login.access_token


def test_workspace_admin_login_requires_2fa_when_policy_enabled(db_session):
    admin = create_user(db_session, "Admin 2FA", "admin-2fa@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, admin)
    workspace.security_preferences = json.dumps({"require_admin_2fa": True})
    membership = (
        db_session.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace.id, WorkspaceMember.user_id == admin.id)
        .first()
    )
    membership.role = MemberRole.ADMIN.value
    secret = generate_totp_secret()
    admin.two_factor_secret = secret
    admin.two_factor_enabled = True
    db_session.commit()

    challenge = auth_router.login(LoginRequest(email=admin.email, password="password123"), db_session)
    assert challenge.requires_2fa is True
    assert challenge.access_token is None

    code = _totp_code(secret, int(time.time() // 30))
    token_response = auth_router.login(
        LoginRequest(email=admin.email, password="password123", otp_code=code),
        db_session,
    )
    assert token_response.access_token
