"""
Tests for focus session lifecycle.
"""

from datetime import datetime

import pytest

from app.models.board import Board, BoardColumn
from app.models.focus import FocusSession, FocusSessionStatus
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
        name=f"WS {owner.id}",
        slug=f"ws-focus-{owner.id}",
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


def make_task_with_board(db, ws, owner):
    board = Board(name="Focus Board", workspace_id=ws.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)

    col = BoardColumn(board_id=board.id, name="Backlog", position=0)
    db.add(col)
    db.commit()
    db.refresh(col)

    task = Task(
        title="Focus Task",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=owner.id,
        status="open",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def make_focus_session(db, ws, user, task, status="running", elapsed=0):
    session = FocusSession(
        workspace_id=ws.id,
        user_id=user.id,
        task_id=task.id,
        status=status,
        total_elapsed_seconds=elapsed,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


# ── Tests ─────────────────────────────────────────────────────────────────────


class TestFocusSessionCreation:
    def test_create_focus_session(self, db_session):
        owner = make_user(db_session, "FocusOwner", "focus-create@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)

        session = make_focus_session(db_session, ws, owner, task)

        assert session.id is not None
        assert session.workspace_id == ws.id
        assert session.user_id == owner.id
        assert session.task_id == task.id
        assert session.status == FocusSessionStatus.RUNNING.value

    def test_focus_session_defaults_to_zero_elapsed(self, db_session):
        owner = make_user(db_session, "FocusZero", "focus-zero@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)

        session = make_focus_session(db_session, ws, owner, task)

        assert session.total_elapsed_seconds == 0


class TestFocusSessionLifecycle:
    def test_pause_running_session(self, db_session):
        owner = make_user(db_session, "FocusPause", "focus-pause@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)
        session = make_focus_session(db_session, ws, owner, task)

        session.status = FocusSessionStatus.PAUSED.value
        session.paused_at = datetime.utcnow()
        db_session.commit()
        db_session.refresh(session)

        assert session.status == FocusSessionStatus.PAUSED.value
        assert session.paused_at is not None

    def test_complete_focus_session(self, db_session):
        owner = make_user(db_session, "FocusComplete", "focus-complete@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)
        session = make_focus_session(db_session, ws, owner, task)

        session.status = FocusSessionStatus.COMPLETED.value
        session.ended_at = datetime.utcnow()
        session.total_elapsed_seconds = 1500
        db_session.commit()
        db_session.refresh(session)

        assert session.status == FocusSessionStatus.COMPLETED.value
        assert session.ended_at is not None
        assert session.total_elapsed_seconds == 1500

    def test_cancel_focus_session(self, db_session):
        owner = make_user(db_session, "FocusCancel", "focus-cancel@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)
        session = make_focus_session(db_session, ws, owner, task)

        session.status = FocusSessionStatus.CANCELLED.value
        session.ended_at = datetime.utcnow()
        db_session.commit()
        db_session.refresh(session)

        assert session.status == FocusSessionStatus.CANCELLED.value

    def test_resume_paused_session(self, db_session):
        owner = make_user(db_session, "FocusResume", "focus-resume@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)
        session = make_focus_session(db_session, ws, owner, task, status="paused")

        session.status = FocusSessionStatus.RUNNING.value
        session.resumed_at = datetime.utcnow()
        db_session.commit()
        db_session.refresh(session)

        assert session.status == FocusSessionStatus.RUNNING.value
        assert session.resumed_at is not None


class TestFocusSessionQuery:
    def test_list_completed_sessions_for_user(self, db_session):
        owner = make_user(db_session, "FocusList", "focus-list@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)

        make_focus_session(db_session, ws, owner, task, status="completed", elapsed=300)
        make_focus_session(db_session, ws, owner, task, status="completed", elapsed=600)
        make_focus_session(db_session, ws, owner, task, status="running")

        completed = (
            db_session.query(FocusSession)
            .filter(
                FocusSession.user_id == owner.id,
                FocusSession.status == FocusSessionStatus.COMPLETED.value,
            )
            .all()
        )

        assert len(completed) == 2

    def test_total_elapsed_for_completed_sessions(self, db_session):
        owner = make_user(db_session, "FocusElapsed", "focus-elapsed@test.com")
        ws = make_workspace(db_session, owner)
        task = make_task_with_board(db_session, ws, owner)

        make_focus_session(db_session, ws, owner, task, status="completed", elapsed=1800)
        make_focus_session(db_session, ws, owner, task, status="completed", elapsed=900)

        sessions = (
            db_session.query(FocusSession)
            .filter(
                FocusSession.user_id == owner.id,
                FocusSession.status == FocusSessionStatus.COMPLETED.value,
            )
            .all()
        )
        total = sum(s.total_elapsed_seconds for s in sessions)
        assert total == 2700

    def test_sessions_scoped_to_workspace(self, db_session):
        owner1 = make_user(db_session, "FocusScope1", "focus-scope1@test.com")
        owner2 = make_user(db_session, "FocusScope2", "focus-scope2@test.com")

        ws1 = make_workspace(db_session, owner1)
        ws2 = Workspace(
            name="WS2 Focus",
            slug=f"ws-focus2-{owner2.id}",
            owner_id=owner2.id,
            is_active=1,
        )
        db_session.add(ws2)
        db_session.commit()
        db_session.refresh(ws2)
        db_session.add(
            WorkspaceMember(
                workspace_id=ws2.id,
                user_id=owner2.id,
                role=MemberRole.OWNER.value,
                status=MemberStatus.ACTIVE.value,
                invited_by=owner2.id,
            )
        )
        db_session.commit()

        task1 = make_task_with_board(db_session, ws1, owner1)

        board2 = Board(name="Board WS2", workspace_id=ws2.id, owner_id=owner2.id)
        db_session.add(board2)
        db_session.commit()
        db_session.refresh(board2)
        col2 = BoardColumn(board_id=board2.id, name="Col", position=0)
        db_session.add(col2)
        db_session.commit()
        db_session.refresh(col2)
        task2 = Task(
            title="T2",
            workspace_id=ws2.id,
            board_id=board2.id,
            column_id=col2.id,
            reporter_id=owner2.id,
            status="open",
        )
        db_session.add(task2)
        db_session.commit()
        db_session.refresh(task2)

        make_focus_session(db_session, ws1, owner1, task1)
        make_focus_session(db_session, ws2, owner2, task2)

        ws1_sessions = (
            db_session.query(FocusSession)
            .filter(FocusSession.workspace_id == ws1.id)
            .all()
        )
        assert len(ws1_sessions) == 1
        assert ws1_sessions[0].user_id == owner1.id
