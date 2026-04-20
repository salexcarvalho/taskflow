import pytest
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
    get_password_hash,
    refresh_access_token,
    revoke_token,
)
from app.services.authorization_service import require_board_access, require_task_access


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
