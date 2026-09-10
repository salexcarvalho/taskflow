import pytest
from fastapi import HTTPException

from app.models.board import Board
from app.models.user import User
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.auth_service import get_password_hash
from app.services.task_service import validate_task_references


def _outside_user(db_session) -> User:
    user = User(
        name="Outside User",
        email="outside-task-reference@test.com",
        password_hash=get_password_hash("password123"),
        role="member",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def test_create_rejects_assignee_outside_workspace(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    board = db.query(Board).filter(Board.workspace_id == workspace.id).first()
    outside = _outside_user(db)
    payload = TaskCreate(
        title="Tenant boundary",
        board_id=board.id,
        assignee_id=outside.id,
    )

    with pytest.raises(HTTPException) as exc:
        validate_task_references(
            db,
            workspace_id=workspace.id,
            board_id=board.id,
            task_data=payload,
        )

    assert exc.value.status_code == 400
    assert "membros ativos" in exc.value.detail


def test_update_rejects_watcher_outside_workspace(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    task = next(iter(seeded_workspace_context["tasks"].values()))
    outside = _outside_user(db)

    with pytest.raises(HTTPException) as exc:
        validate_task_references(
            db,
            workspace_id=workspace.id,
            board_id=task.board_id,
            task_data=TaskUpdate(watcher_user_ids=[outside.id]),
            task_id=task.id,
        )

    assert exc.value.status_code == 400
