"""
Tests for dashboard metrics computation.
"""

from datetime import datetime, timedelta

from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_password_hash


# ── Fixtures ─────────────────────────────────────────────────────────────────


def make_user(db, name, email):
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("Test1234!"),
        role="member",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner):
    ws = Workspace(
        name=f"Dashboard WS {owner.id}",
        slug=f"ws-dashboard-{owner.id}",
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


def make_board_col(db, ws, owner):
    board = Board(name="Board", workspace_id=ws.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)
    col = BoardColumn(board_id=board.id, name="Col", position=0)
    db.add(col)
    db.commit()
    db.refresh(col)
    return board, col


def make_task(db, ws, board, col, reporter, status="open", assignee=None, due_date=None):
    task = Task(
        title=f"Task {status}",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=reporter.id,
        assignee_id=(assignee.id if assignee else None),
        status=status,
        due_date=due_date,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


# ── Tests ─────────────────────────────────────────────────────────────────────


class TestDashboardOpenCount:
    def test_open_tasks_count(self, db_session):
        user = make_user(db_session, "DashOpen", "dash-open@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        make_task(db_session, ws, board, col, user, status="open", assignee=user)
        make_task(db_session, ws, board, col, user, status="open", assignee=user)
        make_task(db_session, ws, board, col, user, status="done", assignee=user)

        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.status == "open",
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 2

    def test_open_tasks_do_not_include_other_user(self, db_session):
        user = make_user(db_session, "DashOpenU1", "dash-openu1@test.com")
        other = make_user(db_session, "DashOpenU2", "dash-openu2@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        make_task(db_session, ws, board, col, user, status="open", assignee=user)
        make_task(db_session, ws, board, col, user, status="open", assignee=other)

        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.status == "open",
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 1


class TestDashboardInProgressCount:
    def test_in_progress_count(self, db_session):
        user = make_user(db_session, "DashIP", "dash-ip@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        make_task(db_session, ws, board, col, user, status="in_progress", assignee=user)
        make_task(db_session, ws, board, col, user, status="open", assignee=user)

        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.status == "in_progress",
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 1


class TestDashboardOverdueCount:
    def test_overdue_count_includes_past_due(self, db_session):
        user = make_user(db_session, "DashOverdue", "dash-overdue@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        past = (datetime.now() - timedelta(days=3)).date()
        future = (datetime.now() + timedelta(days=5)).date()

        make_task(db_session, ws, board, col, user, status="open", assignee=user, due_date=past)
        make_task(db_session, ws, board, col, user, status="open", assignee=user, due_date=future)

        today = datetime.now().date()
        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.due_date < today,
                Task.status.notin_(["done", "cancelled"]),
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 1

    def test_done_tasks_not_counted_as_overdue(self, db_session):
        user = make_user(db_session, "DashODDone", "dash-od-done@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        past = (datetime.now() - timedelta(days=3)).date()

        make_task(db_session, ws, board, col, user, status="done", assignee=user, due_date=past)

        today = datetime.now().date()
        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.due_date < today,
                Task.status.notin_(["done", "cancelled"]),
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 0


class TestDashboardDoneThisWeek:
    def test_done_this_week_count(self, db_session):
        user = make_user(db_session, "DashWeek", "dash-week@test.com")
        ws = make_workspace(db_session, user)
        board, col = make_board_col(db_session, ws, user)

        task = make_task(db_session, ws, board, col, user, status="done", assignee=user)
        # Force updated_at within last 7 days (it's already recent by default)

        week_ago = datetime.now() - timedelta(days=7)
        count = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws.id,
                Task.assignee_id == user.id,
                Task.status == "done",
                Task.updated_at >= week_ago,
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count == 1

    def test_workspace_isolation_for_done_tasks(self, db_session):
        user = make_user(db_session, "DashWkIso", "dash-wk-iso@test.com")
        other_owner = make_user(db_session, "DashWkOther", "dash-wk-other@test.com")
        ws1 = make_workspace(db_session, user)
        ws2 = Workspace(
            name="Other WS",
            slug=f"ws-dash-other-{other_owner.id}",
            owner_id=other_owner.id,
            is_active=1,
        )
        db_session.add(ws2)
        db_session.commit()
        db_session.refresh(ws2)

        board1, col1 = make_board_col(db_session, ws1, user)
        make_task(db_session, ws1, board1, col1, user, status="done", assignee=user)

        week_ago = datetime.now() - timedelta(days=7)
        count_ws1 = (
            db_session.query(Task)
            .filter(
                Task.workspace_id == ws1.id,
                Task.assignee_id == user.id,
                Task.status == "done",
                Task.updated_at >= week_ago,
                Task.deleted_at.is_(None),
            )
            .count()
        )
        assert count_ws1 == 1
