from datetime import date, timedelta

from app.models.board import Board, BoardColumn
from app.models.plan import Plan
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.routers import dashboard as dashboard_router
from app.schemas.task import TaskCreate, TaskMove
from app.services.auth_service import get_password_hash
from app.services.task_service import create_task, move_task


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
        slug=f"workspace-board-status-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    membership = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=owner.id,
        role=MemberRole.OWNER.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=owner.id,
    )
    db_session.add(membership)
    db_session.commit()
    return workspace


def create_plan(db_session, workspace: Workspace, owner: User) -> Plan:
    plan = Plan(
        title="Plano principal",
        workspace_id=workspace.id,
        owner_id=owner.id,
        status="active",
        priority="high",
    )
    db_session.add(plan)
    db_session.commit()
    db_session.refresh(plan)
    return plan


def create_board_with_columns(db_session, workspace: Workspace, owner: User):
    board = Board(
        name="Entrega",
        description="Board de entrega",
        workspace_id=workspace.id,
        owner_id=owner.id,
    )
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)

    columns = [
        BoardColumn(board_id=board.id, name="Backlog", position=0, color="#6B7280", status="backlog"),
        BoardColumn(board_id=board.id, name="Em Progresso", position=1, color="#3B82F6", status="in_progress"),
        BoardColumn(board_id=board.id, name="Concluído", position=2, color="#10B981"),
    ]
    db_session.add_all(columns)
    db_session.commit()

    for column in columns:
        db_session.refresh(column)

    return board, columns


def test_create_task_uses_column_status_when_status_missing(db_session):
    owner = create_user(db_session, "Owner", "owner-board-create@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    plan = create_plan(db_session, workspace, owner)
    board, columns = create_board_with_columns(db_session, workspace, owner)

    task = create_task(
        db_session,
        TaskCreate(
            title="Implementar board",
            board_id=board.id,
            column_id=columns[1].id,
            project_id=plan.id,
        ),
        owner.id,
        workspace.id,
    )

    assert task.status == "in_progress"


def test_move_task_updates_status_from_destination_column(db_session):
    owner = create_user(db_session, "Owner", "owner-board-move@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    plan = create_plan(db_session, workspace, owner)
    board, columns = create_board_with_columns(db_session, workspace, owner)

    task = Task(
        title="Revisar dashboard",
        workspace_id=workspace.id,
        board_id=board.id,
        column_id=columns[0].id,
        assignee_id=owner.id,
        reporter_id=owner.id,
        priority="high",
        status="backlog",
        position=0,
        project_id=plan.id,
    )
    db_session.add(task)
    db_session.commit()
    db_session.refresh(task)

    moved = move_task(
        db_session,
        task,
        TaskMove(column_id=columns[2].id, position=0),
        owner.id,
    )

    assert moved.column_id == columns[2].id
    assert moved.status == "done"


def test_dashboard_counts_backlog_and_planned_as_open(db_session):
    owner = create_user(db_session, "Owner", "owner-dashboard@test.com", "password123")
    teammate = create_user(db_session, "Teammate", "teammate-dashboard@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    plan = create_plan(db_session, workspace, owner)
    board, columns = create_board_with_columns(db_session, workspace, owner)

    yesterday = date.today() - timedelta(days=1)
    tasks = [
        Task(
            title="Backlog",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[0].id,
            assignee_id=owner.id,
            reporter_id=owner.id,
            priority="high",
            status="backlog",
            position=0,
            due_date=yesterday,
            project_id=plan.id,
        ),
        Task(
            title="Planejada",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[0].id,
            assignee_id=None,
            reporter_id=owner.id,
            priority="medium",
            status="planned",
            position=1,
            due_date=date.today(),
            project_id=plan.id,
        ),
        Task(
            title="Aberta",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[0].id,
            assignee_id=owner.id,
            reporter_id=owner.id,
            priority="low",
            status="open",
            position=2,
            project_id=plan.id,
        ),
        Task(
            title="Em andamento",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[1].id,
            assignee_id=teammate.id,
            reporter_id=owner.id,
            priority="urgent",
            status="in_progress",
            position=0,
            project_id=plan.id,
        ),
        Task(
            title="Bloqueada",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[0].id,
            assignee_id=None,
            reporter_id=owner.id,
            priority="critical",
            status="blocked",
            position=3,
            project_id=plan.id,
        ),
        Task(
            title="Concluída",
            workspace_id=workspace.id,
            board_id=board.id,
            column_id=columns[2].id,
            assignee_id=teammate.id,
            reporter_id=owner.id,
            priority="low",
            status="done",
            position=0,
            project_id=plan.id,
        ),
    ]
    db_session.add_all(tasks)
    db_session.commit()

    response = dashboard_router.get_dashboard(workspace_id=workspace.id, db=db_session, current_user=owner)

    assert response.metrics.open == 3
    assert response.metrics.in_progress == 1
    assert response.metrics.overdue == 1
    assert response.metrics.due_today == 1
    assert response.metrics.blocked == 1
    assert response.metrics.critical == 2
    assert response.metrics.done_total == 1
    assert response.running_tasks[0].title == "Em andamento"
