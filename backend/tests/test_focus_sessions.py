import pytest
from fastapi import HTTPException

from app.models.billing import WorkspacePlan
from app.models.board import Board, BoardColumn
from app.models.focus import FocusSession, FocusSessionStatus
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import focus as focus_router
from app.schemas.focus import FocusSessionCreate
from app.services.auth_service import get_password_hash


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def make_user(db, name: str, email: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("password"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner: User, slug_suffix: str = "") -> Workspace:
    slug = f"ws-focus-{owner.id}{slug_suffix}"
    ws = Workspace(name=f"WS {slug}", slug=slug, owner_id=owner.id, is_active=1)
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
    # Use "business" plan so focus limit (500/day) doesn't block tests
    db.add(WorkspacePlan(workspace_id=ws.id, plan_code="business", status="active", monthly_price_usd=0))
    db.commit()
    return ws


def make_board_and_task(db, ws: Workspace, owner: User) -> Task:
    board = Board(name="Board", workspace_id=ws.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)

    col = BoardColumn(board_id=board.id, name="Todo", position=0)
    db.add(col)
    db.commit()
    db.refresh(col)

    task = Task(
        title="Focus Task",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=owner.id,
        priority="medium",
        status="open",
        position=0,
        tags=[],
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


# ---------------------------------------------------------------------------
# start_session
# ---------------------------------------------------------------------------

def test_start_focus_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus1@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    assert session.status == FocusSessionStatus.RUNNING.value
    assert session.task_id == task.id
    assert session.user_id == owner.id
    assert session.workspace_id == ws.id


def test_start_session_blocks_when_already_running(db_session):
    owner = make_user(db_session, "Owner", "owner-focus2@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    with pytest.raises(HTTPException) as exc:
        focus_router.start_session(
            session_data=FocusSessionCreate(task_id=task.id),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400
    assert "ativa" in exc.value.detail.lower()


def test_start_session_blocks_when_paused_session_exists(db_session):
    owner = make_user(db_session, "Owner", "owner-focus3@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)

    task2 = make_board_and_task(db_session, ws, owner)
    with pytest.raises(HTTPException) as exc:
        focus_router.start_session(
            session_data=FocusSessionCreate(task_id=task2.id),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400
    assert "pausada" in exc.value.detail.lower()


# ---------------------------------------------------------------------------
# pause_session
# ---------------------------------------------------------------------------

def test_pause_running_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus4@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    paused = focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)

    assert paused.status == FocusSessionStatus.PAUSED.value
    assert paused.paused_at is not None


def test_pause_nonexistent_session_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-focus5@test.com")

    with pytest.raises(HTTPException) as exc:
        focus_router.pause_session(session_id=99999, db=db_session, current_user=owner)
    assert exc.value.status_code == 404


def test_pause_session_owned_by_another_user_raises_403(db_session):
    owner = make_user(db_session, "Owner", "owner-focus6@test.com")
    other = make_user(db_session, "Other", "other-focus6@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    with pytest.raises(HTTPException) as exc:
        focus_router.pause_session(session_id=session.id, db=db_session, current_user=other)
    assert exc.value.status_code == 403


def test_pause_already_paused_session_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-focus7@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)

    with pytest.raises(HTTPException) as exc:
        focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)
    assert exc.value.status_code == 400


# ---------------------------------------------------------------------------
# resume_session
# ---------------------------------------------------------------------------

def test_resume_paused_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus8@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)
    resumed = focus_router.resume_session(session_id=session.id, db=db_session, current_user=owner)

    assert resumed.status == FocusSessionStatus.RUNNING.value
    assert resumed.resumed_at is not None


def test_resume_nonexistent_session_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-focus9@test.com")

    with pytest.raises(HTTPException) as exc:
        focus_router.resume_session(session_id=99999, db=db_session, current_user=owner)
    assert exc.value.status_code == 404


def test_resume_running_session_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-focus10@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    with pytest.raises(HTTPException) as exc:
        focus_router.resume_session(session_id=session.id, db=db_session, current_user=owner)
    assert exc.value.status_code == 400


def test_resume_session_owned_by_another_raises_403(db_session):
    owner = make_user(db_session, "Owner", "owner-focus11@test.com")
    other = make_user(db_session, "Other", "other-focus11@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)

    with pytest.raises(HTTPException) as exc:
        focus_router.resume_session(session_id=session.id, db=db_session, current_user=other)
    assert exc.value.status_code == 403


# ---------------------------------------------------------------------------
# finish_session
# ---------------------------------------------------------------------------

def test_finish_running_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus12@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    finished = focus_router.finish_session(session_id=session.id, db=db_session, current_user=owner)

    assert finished.status == FocusSessionStatus.COMPLETED.value
    assert finished.ended_at is not None


def test_finish_paused_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus13@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)
    finished = focus_router.finish_session(session_id=session.id, db=db_session, current_user=owner)

    assert finished.status == FocusSessionStatus.COMPLETED.value


def test_finish_already_completed_session_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-focus14@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.finish_session(session_id=session.id, db=db_session, current_user=owner)

    with pytest.raises(HTTPException) as exc:
        focus_router.finish_session(session_id=session.id, db=db_session, current_user=owner)
    assert exc.value.status_code == 400


# ---------------------------------------------------------------------------
# cancel_session
# ---------------------------------------------------------------------------

def test_cancel_running_session(db_session):
    owner = make_user(db_session, "Owner", "owner-focus15@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    cancelled = focus_router.cancel_session(session_id=session.id, db=db_session, current_user=owner)

    assert cancelled.status == FocusSessionStatus.CANCELLED.value
    assert cancelled.ended_at is not None


def test_cancel_completed_session_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-focus16@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.finish_session(session_id=session.id, db=db_session, current_user=owner)

    with pytest.raises(HTTPException) as exc:
        focus_router.cancel_session(session_id=session.id, db=db_session, current_user=owner)
    assert exc.value.status_code == 400


def test_cancel_session_owned_by_another_raises_403(db_session):
    owner = make_user(db_session, "Owner", "owner-focus17@test.com")
    other = make_user(db_session, "Other", "other-focus17@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    with pytest.raises(HTTPException) as exc:
        focus_router.cancel_session(session_id=session.id, db=db_session, current_user=other)
    assert exc.value.status_code == 403


# ---------------------------------------------------------------------------
# get_active_session
# ---------------------------------------------------------------------------

def test_get_active_session_returns_running(db_session):
    owner = make_user(db_session, "Owner", "owner-focus18@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    active = focus_router.get_active_session(workspace_id=ws.id, db=db_session, current_user=owner)
    assert active is not None
    assert active.status == FocusSessionStatus.RUNNING.value


def test_get_active_session_returns_paused_when_no_running(db_session):
    owner = make_user(db_session, "Owner", "owner-focus19@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    session = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.pause_session(session_id=session.id, db=db_session, current_user=owner)

    active = focus_router.get_active_session(workspace_id=ws.id, db=db_session, current_user=owner)
    assert active is not None
    assert active.status == FocusSessionStatus.PAUSED.value


def test_get_active_session_returns_none_when_no_sessions(db_session):
    owner = make_user(db_session, "Owner", "owner-focus20@test.com")
    ws = make_workspace(db_session, owner)

    active = focus_router.get_active_session(workspace_id=ws.id, db=db_session, current_user=owner)
    assert active is None


# ---------------------------------------------------------------------------
# list_sessions
# ---------------------------------------------------------------------------

def test_list_sessions_returns_completed_and_cancelled(db_session):
    owner = make_user(db_session, "Owner", "owner-focus21@test.com")
    ws = make_workspace(db_session, owner)
    task = make_board_and_task(db_session, ws, owner)

    # Session 1: complete it
    s1 = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.finish_session(session_id=s1.id, db=db_session, current_user=owner)

    # Session 2: cancel it
    s2 = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.cancel_session(session_id=s2.id, db=db_session, current_user=owner)

    # Session 3: still running (should NOT appear in list)
    focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task.id),
        db=db_session,
        current_user=owner,
    )

    history = focus_router.list_sessions(
        workspace_id=ws.id,
        task_id=None,
        from_date=None,
        to_date=None,
        page=1,
        limit=20,
        db=db_session,
        current_user=owner,
    )

    assert history.total == 2
    statuses = {s.status for s in history.items}
    assert FocusSessionStatus.RUNNING.value not in statuses


def test_list_sessions_filters_by_task_id(db_session):
    owner = make_user(db_session, "Owner", "owner-focus22@test.com")
    ws = make_workspace(db_session, owner)
    task_a = make_board_and_task(db_session, ws, owner)
    task_b = make_board_and_task(db_session, ws, owner)

    s = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task_a.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.finish_session(session_id=s.id, db=db_session, current_user=owner)

    s2 = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task_b.id),
        db=db_session,
        current_user=owner,
    )
    focus_router.finish_session(session_id=s2.id, db=db_session, current_user=owner)

    history = focus_router.list_sessions(
        workspace_id=ws.id,
        task_id=task_a.id,
        from_date=None,
        to_date=None,
        page=1,
        limit=20,
        db=db_session,
        current_user=owner,
    )
    assert history.total == 1
    assert history.items[0].task_id == task_a.id


def test_list_sessions_scoped_to_workspace(db_session):
    owner = make_user(db_session, "Owner", "owner-focus23@test.com")
    ws1 = make_workspace(db_session, owner, slug_suffix="-a")
    ws2 = make_workspace(db_session, owner, slug_suffix="-b")
    task1 = make_board_and_task(db_session, ws1, owner)
    task2 = make_board_and_task(db_session, ws2, owner)

    s1 = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task1.id), db=db_session, current_user=owner
    )
    focus_router.finish_session(session_id=s1.id, db=db_session, current_user=owner)

    s2 = focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task2.id), db=db_session, current_user=owner
    )
    focus_router.finish_session(session_id=s2.id, db=db_session, current_user=owner)

    history_ws1 = focus_router.list_sessions(
        workspace_id=ws1.id,
        task_id=None,
        from_date=None,
        to_date=None,
        page=1,
        limit=20,
        db=db_session,
        current_user=owner,
    )
    assert history_ws1.total == 1
    assert history_ws1.items[0].task_id == task1.id


def test_get_active_session_scoped_to_workspace(db_session):
    owner = make_user(db_session, "Owner", "owner-focus24@test.com")
    ws1 = make_workspace(db_session, owner, slug_suffix="-a")
    ws2 = make_workspace(db_session, owner, slug_suffix="-b")
    task1 = make_board_and_task(db_session, ws1, owner)

    focus_router.start_session(
        session_data=FocusSessionCreate(task_id=task1.id), db=db_session, current_user=owner
    )

    active_ws1 = focus_router.get_active_session(workspace_id=ws1.id, db=db_session, current_user=owner)
    assert active_ws1 is not None

    active_ws2 = focus_router.get_active_session(workspace_id=ws2.id, db=db_session, current_user=owner)
    assert active_ws2 is None
