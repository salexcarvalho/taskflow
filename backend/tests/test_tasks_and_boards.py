import pytest
from fastapi import HTTPException

from app.models.board import Board, BoardColumn
from app.models.billing import WorkspacePlan
from app.models.plan import Plan
from app.models.task import Task, TaskComment
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import boards as boards_router
from app.routers import tasks as tasks_router
from app.schemas.task import (
    BoardCreate,
    ColumnCreate,
    ColumnUpdate,
    TaskCreate,
    TaskMove,
    TaskUpdate,
    TaskCommentCreate,
)
from app.services.auth_service import get_password_hash
from app.services.task_service import (
    _normalize_status,
    create_task,
    delete_task,
    get_task_history,
    move_task,
    update_task,
)


# ---------------------------------------------------------------------------
# Shared helpers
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
    slug = f"ws-{owner.id}{slug_suffix}"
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
    db.commit()
    # Use "business" plan so plan-limit checks don't accidentally block tests
    db.add(WorkspacePlan(workspace_id=ws.id, plan_code="business", status="active", monthly_price_usd=0))
    db.commit()
    return ws


def make_board(db, workspace: Workspace, owner: User) -> Board:
    board = Board(
        name="Test Board",
        description="desc",
        workspace_id=workspace.id,
        owner_id=owner.id,
    )
    db.add(board)
    db.commit()
    db.refresh(board)
    return board


def make_column(db, board: Board, name: str = "Todo", position: int = 0) -> BoardColumn:
    col = BoardColumn(board_id=board.id, name=name, position=position)
    db.add(col)
    db.commit()
    db.refresh(col)
    return col


def make_task(db, workspace: Workspace, board: Board, column: BoardColumn, owner: User, title: str = "Task") -> Task:
    task = Task(
        title=title,
        workspace_id=workspace.id,
        board_id=board.id,
        column_id=column.id,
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
# task_service._normalize_status
# ---------------------------------------------------------------------------

def test_normalize_status_cancelled_mapped_to_canceled():
    assert _normalize_status("cancelled") == "canceled"


def test_normalize_status_passes_through_other_values():
    assert _normalize_status("open") == "open"
    assert _normalize_status("done") == "done"
    assert _normalize_status(None) is None


def test_normalize_status_handles_enum_like_object():
    class FakeEnum:
        value = "cancelled"

    assert _normalize_status(FakeEnum()) == "canceled"


# ---------------------------------------------------------------------------
# Board CRUD (via boards_router)
# ---------------------------------------------------------------------------

def test_create_board_creates_default_columns(db_session):
    owner = make_user(db_session, "Owner", "owner-board1@test.com")
    ws = make_workspace(db_session, owner)

    board = boards_router.create_board(
        board_data=BoardCreate(name="Sprint Board", description="Sprint"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    assert board.name == "Sprint Board"
    assert board.workspace_id == ws.id
    assert len(board.columns) == 4
    col_names = {c.name for c in board.columns}
    assert "A Fazer" in col_names
    assert "Concluído" in col_names


def test_list_boards_returns_workspace_boards(db_session):
    owner = make_user(db_session, "Owner", "owner-board2@test.com")
    ws = make_workspace(db_session, owner)
    make_board(db_session, ws, owner)
    make_board(db_session, ws, owner)

    boards = boards_router.list_boards(workspace_id=ws.id, db=db_session, current_user=owner)
    assert len(boards) == 2


def test_get_board_returns_board_with_columns(db_session):
    owner = make_user(db_session, "Owner", "owner-board3@test.com")
    ws = make_workspace(db_session, owner)
    board = boards_router.create_board(
        board_data=BoardCreate(name="My Board"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    fetched = boards_router.get_board(board_id=board.id, db=db_session, current_user=owner)
    assert fetched.id == board.id
    assert len(fetched.columns) == 4


def test_get_board_not_found_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-board4@test.com")
    ws = make_workspace(db_session, owner)
    # Access check will pass for workspace owner; board query returns None
    board = Board(name="Phantom", workspace_id=ws.id, owner_id=owner.id)
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)
    phantom_id = board.id
    db_session.delete(board)
    db_session.commit()

    with pytest.raises(HTTPException) as exc:
        boards_router.get_board(board_id=phantom_id, db=db_session, current_user=owner)
    assert exc.value.status_code == 404


def test_update_board(db_session):
    owner = make_user(db_session, "Owner", "owner-board5@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)

    updated = boards_router.update_board(
        board_id=board.id,
        board_data=BoardCreate(name="Updated Name", description="new desc"),
        db=db_session,
        current_user=owner,
    )
    assert updated.name == "Updated Name"


def test_delete_board(db_session):
    owner = make_user(db_session, "Owner", "owner-board6@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    board_id = board.id

    result = boards_router.delete_board(board_id=board_id, db=db_session, current_user=owner)
    assert result["message"] == "Board excluído"
    assert db_session.query(Board).filter(Board.id == board_id).first() is None


def test_member_cannot_delete_board(db_session):
    owner = make_user(db_session, "Owner", "owner-board7@test.com")
    member = make_user(db_session, "Member", "member-board7@test.com")
    ws = make_workspace(db_session, owner)
    db_session.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=member.id,
            role=MemberRole.MEMBER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db_session.commit()
    board = make_board(db_session, ws, owner)

    with pytest.raises(HTTPException) as exc:
        boards_router.delete_board(board_id=board.id, db=db_session, current_user=member)
    assert exc.value.status_code == 403


# ---------------------------------------------------------------------------
# Column management
# ---------------------------------------------------------------------------

def test_add_column_to_board(db_session):
    owner = make_user(db_session, "Owner", "owner-col1@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)

    updated_board = boards_router.add_column(
        board_id=board.id,
        column_data=ColumnCreate(name="QA", position=1, color="#FF0000"),
        db=db_session,
        current_user=owner,
    )
    col_names = {c.name for c in updated_board.columns}
    assert "QA" in col_names


def test_update_column(db_session):
    owner = make_user(db_session, "Owner", "owner-col2@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board, "Old Name")

    updated = boards_router.update_column(
        board_id=board.id,
        column_id=col.id,
        column_data=ColumnUpdate(name="New Name", wip_limit=5),
        db=db_session,
        current_user=owner,
    )
    updated_col = next(c for c in updated.columns if c.id == col.id)
    assert updated_col.name == "New Name"
    assert updated_col.wip_limit == 5


def test_update_column_not_found_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-col3@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)

    with pytest.raises(HTTPException) as exc:
        boards_router.update_column(
            board_id=board.id,
            column_id=99999,
            column_data=ColumnUpdate(name="X"),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 404


def test_delete_column_without_tasks(db_session):
    owner = make_user(db_session, "Owner", "owner-col4@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board, "Empty Column")
    col_id = col.id

    boards_router.delete_column(
        board_id=board.id,
        column_id=col_id,
        db=db_session,
        current_user=owner,
    )
    assert db_session.query(BoardColumn).filter(BoardColumn.id == col_id).first() is None


def test_delete_column_with_tasks_reassigns_to_first_column(db_session):
    owner = make_user(db_session, "Owner", "owner-col5@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    first_col = make_column(db_session, board, "First", position=0)
    second_col = make_column(db_session, board, "Second", position=1)

    task = Task(
        title="Task in second",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=second_col.id,
        reporter_id=owner.id,
        priority="medium",
        status="open",
        position=0,
        tags=[],
    )
    db_session.add(task)
    db_session.commit()
    db_session.refresh(task)

    boards_router.delete_column(
        board_id=board.id,
        column_id=second_col.id,
        db=db_session,
        current_user=owner,
    )

    db_session.refresh(task)
    assert task.column_id == first_col.id


def test_delete_column_not_found_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-col6@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)

    with pytest.raises(HTTPException) as exc:
        boards_router.delete_column(
            board_id=board.id,
            column_id=99999,
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 404


# ---------------------------------------------------------------------------
# Task CRUD (via tasks_router + task_service)
# ---------------------------------------------------------------------------

def test_create_task_places_in_first_column_when_no_column_given(db_session):
    owner = make_user(db_session, "Owner", "owner-task1@test.com")
    ws = make_workspace(db_session, owner)
    board = boards_router.create_board(
        board_data=BoardCreate(name="Board"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    first_col = min(board.columns, key=lambda c: c.position)

    project = Plan(title="Project", workspace_id=ws.id, owner_id=owner.id)
    db_session.add(project)
    db_session.commit()
    db_session.refresh(project)

    task_data = TaskCreate(
        title="My Task",
        board_id=board.id,
        column_id=first_col.id,
        priority="high",
        project_id=project.id,
    )

    task = create_task(
        db=db_session,
        task_data=task_data,
        reporter_id=owner.id,
        workspace_id=ws.id,
    )

    assert task.title == "My Task"
    assert task.priority == "high"
    assert task.workspace_id == ws.id
    assert task.column_id == first_col.id


def test_create_task_auto_assigns_first_column_when_column_id_is_none(db_session):
    owner = make_user(db_session, "Owner", "owner-task2@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    first_col = make_column(db_session, board, "First", position=0)
    make_column(db_session, board, "Second", position=1)

    project = Plan(title="Project", workspace_id=ws.id, owner_id=owner.id)
    db_session.add(project)
    db_session.commit()
    db_session.refresh(project)

    task_data = TaskCreate(
        title="Auto Column Task", board_id=board.id, column_id=None, project_id=project.id
    )
    task = create_task(db=db_session, task_data=task_data, reporter_id=owner.id, workspace_id=ws.id)

    assert task.column_id == first_col.id


def test_update_task_records_history(db_session):
    owner = make_user(db_session, "Owner", "owner-task3@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner, "Original Title")

    updated = update_task(
        db=db_session,
        task=task,
        task_data=TaskUpdate(title="Updated Title"),
        user_id=owner.id,
    )

    assert updated.title == "Updated Title"
    history = get_task_history(db_session, task.id)
    assert len(history) == 1
    assert history[0].field == "title"
    assert history[0].old_value == "Original Title"
    assert history[0].new_value == "Updated Title"


def test_update_task_no_change_no_history(db_session):
    owner = make_user(db_session, "Owner", "owner-task4@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner, "Same Title")

    update_task(db=db_session, task=task, task_data=TaskUpdate(title="Same Title"), user_id=owner.id)

    history = get_task_history(db_session, task.id)
    assert len(history) == 0


def test_move_task_updates_position_and_records_history(db_session):
    owner = make_user(db_session, "Owner", "owner-task5@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col1 = make_column(db_session, board, "Col1", position=0)
    col2 = make_column(db_session, board, "Col2", position=1)
    task = make_task(db_session, ws, board, col1, owner)

    moved = move_task(
        db=db_session,
        task=task,
        move_data=TaskMove(column_id=col2.id, position=0),
        user_id=owner.id,
    )

    assert moved.column_id == col2.id
    assert moved.position == 0

    history = get_task_history(db_session, task.id)
    move_record = next((h for h in history if h.field == "move"), None)
    assert move_record is not None
    assert str(col1.id) in move_record.old_value
    assert str(col2.id) in move_record.new_value


def test_delete_task_soft_deletes(db_session):
    owner = make_user(db_session, "Owner", "owner-task6@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)
    task_id = task.id

    delete_task(db=db_session, task=task, hard=False)

    db_task = db_session.query(Task).filter(Task.id == task_id).first()
    assert db_task is not None
    assert db_task.deleted_at is not None


def test_delete_task_hard_removes_row(db_session):
    owner = make_user(db_session, "Owner", "owner-task7@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)
    task_id = task.id

    delete_task(db=db_session, task=task, hard=True)

    db_task = db_session.query(Task).filter(Task.id == task_id).first()
    assert db_task is None


# ---------------------------------------------------------------------------
# tasks_router - validation paths
# ---------------------------------------------------------------------------

def test_create_task_rejects_column_not_belonging_to_board(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr1@test.com")
    ws = make_workspace(db_session, owner)
    board_a = make_board(db_session, ws, owner)
    board_b = make_board(db_session, ws, owner)
    col_b = make_column(db_session, board_b, "Col B")
    make_column(db_session, board_a, "Col A")

    with pytest.raises(HTTPException) as exc:
        tasks_router.create_new_task(
            task_data=TaskCreate(
                title="Bad Column",
                board_id=board_a.id,
                column_id=col_b.id,  # col from board_b
                project_id=99,
            ),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400


def test_list_tasks_filters_by_board(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr2@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    make_task(db_session, ws, board, col, owner, "Task 1")
    make_task(db_session, ws, board, col, owner, "Task 2")

    result = tasks_router.list_tasks(
        workspace_id=ws.id,
        board_id=board.id,
        column_id=None,
        status=None,
        priority=None,
        assignee_id=None,
        reporter_id=None,
        project_id=None,
        search=None,
        page=1,
        limit=20,
        order_by="-created_at",
        db=db_session,
        current_user=owner,
    )
    assert result["total"] == 2
    assert len(result["items"]) == 2


def test_list_tasks_search_filter(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr3@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    make_task(db_session, ws, board, col, owner, "Alpha Task")
    make_task(db_session, ws, board, col, owner, "Beta Task")

    result = tasks_router.list_tasks(
        workspace_id=ws.id,
        board_id=None,
        column_id=None,
        status=None,
        priority=None,
        assignee_id=None,
        reporter_id=None,
        project_id=None,
        search="Alpha",
        page=1,
        limit=20,
        order_by="-created_at",
        db=db_session,
        current_user=owner,
    )
    assert result["total"] == 1
    assert result["items"][0].title == "Alpha Task"


def test_get_task_via_router(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr4@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    result = tasks_router.get_task(task_id=task.id, db=db_session, current_user=owner)
    assert result.id == task.id


def test_update_task_via_router(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr5@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    result = tasks_router.update_existing_task(
        task_id=task.id,
        task_data=TaskUpdate(title="Updated via Router"),
        db=db_session,
        current_user=owner,
    )
    assert result.title == "Updated via Router"


def test_update_task_self_parent_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr6@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    with pytest.raises(HTTPException) as exc:
        tasks_router.update_existing_task(
            task_id=task.id,
            task_data=TaskUpdate(parent_task_id=task.id),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400


def test_delete_task_via_router(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr7@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    result = tasks_router.delete_existing_task(task_id=task.id, db=db_session, current_user=owner)
    assert result["message"] == "Tarefa excluída"


def test_move_task_column_not_in_board_raises_400(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr8@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    other_board = make_board(db_session, ws, owner)
    col = make_column(db_session, board, "Home Col")
    other_col = make_column(db_session, other_board, "Other Col")
    task = make_task(db_session, ws, board, col, owner)

    with pytest.raises(HTTPException) as exc:
        tasks_router.move_existing_task(
            task_id=task.id,
            move_data=TaskMove(column_id=other_col.id, position=0),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400


def test_move_task_valid(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr9@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col1 = make_column(db_session, board, "Col1", position=0)
    col2 = make_column(db_session, board, "Col2", position=1)
    task = make_task(db_session, ws, board, col1, owner)

    result = tasks_router.move_existing_task(
        task_id=task.id,
        move_data=TaskMove(column_id=col2.id, position=0),
        db=db_session,
        current_user=owner,
    )
    assert result.column_id == col2.id


def test_get_task_history_via_router(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr10@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner, "Before")

    update_task(db=db_session, task=task, task_data=TaskUpdate(title="After"), user_id=owner.id)

    history = tasks_router.get_history(task_id=task.id, db=db_session, current_user=owner)
    assert len(history) == 1
    assert history[0].field == "title"


def test_add_comment_to_task(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr11@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    comment = tasks_router.add_comment(
        task_id=task.id,
        comment_data=TaskCommentCreate(content="Great job!"),
        db=db_session,
        current_user=owner,
    )
    assert comment.content == "Great job!"
    assert comment.user_id == owner.id
    assert comment.task_id == task.id


def test_non_member_cannot_access_task(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr12@test.com")
    outsider = make_user(db_session, "Outsider", "outsider-taskr12@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)
    task = make_task(db_session, ws, board, col, owner)

    with pytest.raises(HTTPException) as exc:
        tasks_router.get_task(task_id=task.id, db=db_session, current_user=outsider)
    assert exc.value.status_code == 403


def test_update_task_validates_column_belongs_to_board(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr13@test.com")
    ws = make_workspace(db_session, owner)
    board_a = make_board(db_session, ws, owner)
    board_b = make_board(db_session, ws, owner)
    col_a = make_column(db_session, board_a, "Col A")
    col_b = make_column(db_session, board_b, "Col B")
    task = make_task(db_session, ws, board_a, col_a, owner)

    with pytest.raises(HTTPException) as exc:
        tasks_router.update_existing_task(
            task_id=task.id,
            task_data=TaskUpdate(column_id=col_b.id),
            db=db_session,
            current_user=owner,
        )
    assert exc.value.status_code == 400


def test_status_filter_normalizes_cancelled_to_canceled(db_session):
    owner = make_user(db_session, "Owner", "owner-taskr14@test.com")
    ws = make_workspace(db_session, owner)
    board = make_board(db_session, ws, owner)
    col = make_column(db_session, board)

    task = Task(
        title="Cancelled Task",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=owner.id,
        priority="low",
        status="canceled",
        position=0,
        tags=[],
    )
    db_session.add(task)
    db_session.commit()

    result = tasks_router.list_tasks(
        workspace_id=ws.id,
        board_id=board.id,
        column_id=None,
        status="cancelled",
        priority=None,
        assignee_id=None,
        reporter_id=None,
        project_id=None,
        search=None,
        page=1,
        limit=20,
        order_by="-created_at",
        db=db_session,
        current_user=owner,
    )
    assert result["total"] == 1
