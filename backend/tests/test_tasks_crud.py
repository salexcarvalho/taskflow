"""
Tests for task CRUD operations and permission enforcement.
"""

import pytest
from fastapi import HTTPException

from app.models.board import Board, BoardColumn
from app.models.plan import Plan
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.auth_service import get_password_hash
from app.services.authorization_service import (
    require_permission,
    require_task_access,
)
from app.services.task_service import (
    create_task,
    delete_task,
    get_tasks,
    update_task,
)


# ── Fixtures ─────────────────────────────────────────────────────────────────


def make_user(db, name, email, role="member"):
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("Test1234!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner):
    ws = Workspace(
        name=f"WS {owner.id}",
        slug=f"ws-tasks-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db.add(ws)
    db.commit()
    db.refresh(ws)

    db.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=owner.id,
            role=MemberRole.OWNER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db.commit()
    return ws


def make_board_with_column(db, ws, owner):
    board = Board(name="Test Board", workspace_id=ws.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)

    col = BoardColumn(board_id=board.id, name="Backlog", position=0)
    db.add(col)
    db.commit()
    db.refresh(col)
    return board, col


def make_plan(db, ws, owner):
    plan = Plan(
        title="Default Plan",
        workspace_id=ws.id,
        owner_id=owner.id,
        status="active",
        priority="medium",
        tags=[],
        is_favorite=0,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


def make_task(db, board, col, ws, reporter, title="Task", status="open", priority="medium"):
    task = Task(
        title=title,
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=reporter.id,
        priority=priority,
        status=status,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


# ── Tests ─────────────────────────────────────────────────────────────────────


class TestCreateTask:
    def test_create_task_basic(self, db_session):
        owner = make_user(db_session, "Owner", "owner-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        plan = make_plan(db_session, ws, owner)

        task_data = TaskCreate(title="My task", board_id=board.id, priority="high", project_id=plan.id)
        task = create_task(db_session, task_data, owner.id, workspace_id=ws.id)

        assert task.id is not None
        assert task.title == "My task"
        assert task.priority == "high"
        assert task.workspace_id == ws.id
        assert task.board_id == board.id

    def test_create_task_with_column(self, db_session):
        owner = make_user(db_session, "Owner2", "owner2-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        plan = make_plan(db_session, ws, owner)

        task_data = TaskCreate(title="Columned task", board_id=board.id, column_id=col.id, project_id=plan.id)
        task = create_task(db_session, task_data, owner.id, workspace_id=ws.id)

        assert task.column_id == col.id

    def test_create_task_auto_assigns_first_column(self, db_session):
        owner = make_user(db_session, "Owner3", "owner3-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        plan = make_plan(db_session, ws, owner)

        task_data = TaskCreate(title="Auto column task", board_id=board.id, project_id=plan.id)
        task = create_task(db_session, task_data, owner.id, workspace_id=ws.id)

        assert task.column_id == col.id


class TestReadTasks:
    def test_list_tasks_returns_workspace_tasks(self, db_session):
        owner = make_user(db_session, "Reader", "reader-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)

        make_task(db_session, board, col, ws, owner, "Task A")
        make_task(db_session, board, col, ws, owner, "Task B")

        tasks, total = get_tasks(
            db_session, ws.id, None, None, None, None, None, None, None, None, 1, 20, "-created_at"
        )
        assert total == 2
        titles = {t.title for t in tasks}
        assert "Task A" in titles
        assert "Task B" in titles

    def test_list_tasks_filter_by_status(self, db_session):
        owner = make_user(db_session, "Filterer", "filterer-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)

        make_task(db_session, board, col, ws, owner, "Open task", status="open")
        make_task(db_session, board, col, ws, owner, "Done task", status="done")

        tasks, total = get_tasks(
            db_session, ws.id, None, None, "open", None, None, None, None, None, 1, 20, "-created_at"
        )
        assert total == 1
        assert tasks[0].title == "Open task"

    def test_list_tasks_filter_by_priority(self, db_session):
        owner = make_user(db_session, "PriFilter", "prifilter-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)

        make_task(db_session, board, col, ws, owner, "High task", priority="high")
        make_task(db_session, board, col, ws, owner, "Low task", priority="low")

        tasks, total = get_tasks(
            db_session, ws.id, None, None, None, "high", None, None, None, None, 1, 20, "-created_at"
        )
        assert total == 1
        assert tasks[0].title == "High task"

    def test_list_tasks_search(self, db_session):
        owner = make_user(db_session, "Searcher", "searcher-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)

        make_task(db_session, board, col, ws, owner, "Deploy pipeline")
        make_task(db_session, board, col, ws, owner, "Fix bug")

        tasks, total = get_tasks(
            db_session, ws.id, None, None, None, None, None, None, "Deploy", None, 1, 20, "-created_at"
        )
        assert total == 1
        assert tasks[0].title == "Deploy pipeline"

    def test_list_tasks_does_not_include_deleted(self, db_session):
        from datetime import datetime

        owner = make_user(db_session, "Deleter", "deleter-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)

        task = make_task(db_session, board, col, ws, owner, "Soft deleted")
        task.deleted_at = datetime.utcnow()
        db_session.commit()

        tasks, total = get_tasks(
            db_session, ws.id, None, None, None, None, None, None, None, None, 1, 20, "-created_at"
        )
        assert total == 0


class TestUpdateTask:
    def test_update_task_title(self, db_session):
        owner = make_user(db_session, "Updater", "updater-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner, "Original")

        updated = update_task(db_session, task, TaskUpdate(title="Updated"), owner.id)

        assert updated.title == "Updated"

    def test_update_task_status(self, db_session):
        owner = make_user(db_session, "StatusUp", "statusup-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner)

        updated = update_task(db_session, task, TaskUpdate(status="done"), owner.id)

        assert updated.status == "done"

    def test_update_task_priority(self, db_session):
        owner = make_user(db_session, "PriUp", "priup-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner)

        updated = update_task(db_session, task, TaskUpdate(priority="critical"), owner.id)

        assert updated.priority == "critical"


class TestDeleteTask:
    def test_delete_task_soft_deletes(self, db_session):
        owner = make_user(db_session, "DelOwner", "delowner-tc@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner)
        task_id = task.id

        delete_task(db_session, task)

        refreshed = db_session.query(Task).filter(Task.id == task_id).first()
        assert refreshed is not None
        assert refreshed.deleted_at is not None


class TestTaskPermissions:
    def test_guest_cannot_access_task_from_other_workspace(self, db_session):
        owner = make_user(db_session, "Owner X", "ownerx-perm@test.com", "member")
        other_user = make_user(db_session, "Other", "other-perm@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner)

        with pytest.raises(HTTPException) as exc_info:
            require_task_access(db_session, other_user, task.id, write=False)
        assert exc_info.value.status_code == 403

    def test_owner_can_write_task(self, db_session):
        owner = make_user(db_session, "WriteOwner", "writeowner-perm@test.com", "member")
        ws = make_workspace(db_session, owner)
        board, col = make_board_with_column(db_session, ws, owner)
        task = make_task(db_session, board, col, ws, owner)

        result = require_task_access(db_session, owner, task.id, write=True)
        assert result.id == task.id
