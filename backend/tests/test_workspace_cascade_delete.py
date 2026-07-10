from app.models.audit import AuditLog, Notification, NotificationPreference
from app.models.ai import WorkspaceAIBudget
from app.models.billing import WorkspacePlan
from app.models.board import Board, BoardColumn
from app.models.focus import FocusSession
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import workspaces as workspace_router
from app.services.auth_service import get_password_hash


def _make_user(db, email: str) -> User:
    user = User(
        name="Owner",
        email=email,
        password_hash=get_password_hash("password123"),
        role="member",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_delete_workspace_cascades_dependent_rows(db_session):
    owner = _make_user(db_session, "owner-cascade@test.com")

    workspace = Workspace(name="Cascade WS", slug="ws-cascade-1", owner_id=owner.id, is_active=1)
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    db_session.add(
        WorkspaceMember(
            workspace_id=workspace.id,
            user_id=owner.id,
            role=MemberRole.ADMIN.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db_session.commit()

    board = Board(name="Board", workspace_id=workspace.id, owner_id=owner.id)
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)

    column = BoardColumn(board_id=board.id, name="Todo", position=0)
    db_session.add(column)
    db_session.commit()
    db_session.refresh(column)

    task = Task(
        title="Task",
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

    db_session.add(
        FocusSession(workspace_id=workspace.id, user_id=owner.id, task_id=task.id, status="completed")
    )
    db_session.add(
        Notification(
            workspace_id=workspace.id,
            user_id=owner.id,
            title="Hi",
            message="Body",
        )
    )
    db_session.add(NotificationPreference(workspace_id=workspace.id, user_id=owner.id))
    db_session.add(WorkspaceAIBudget(workspace_id=workspace.id))
    db_session.add(WorkspacePlan(workspace_id=workspace.id, plan_code="free", status="active"))
    db_session.commit()

    workspace_id = workspace.id

    workspace_router.delete_workspace(workspace_id=workspace_id, db=db_session, current_user=owner)

    assert db_session.query(Workspace).filter(Workspace.id == workspace_id).first() is None
    assert db_session.query(FocusSession).filter(FocusSession.workspace_id == workspace_id).count() == 0
    assert db_session.query(Notification).filter(Notification.workspace_id == workspace_id).count() == 0
    assert (
        db_session.query(NotificationPreference)
        .filter(NotificationPreference.workspace_id == workspace_id)
        .count()
        == 0
    )
    assert (
        db_session.query(WorkspaceAIBudget).filter(WorkspaceAIBudget.workspace_id == workspace_id).count()
        == 0
    )
    assert (
        db_session.query(WorkspacePlan).filter(WorkspacePlan.workspace_id == workspace_id).count() == 0
    )

    # The workspace-deletion audit entry is itself workspace-scoped, so it is
    # cascaded away with the rest of the tenant data — there is no orphaned
    # audit_logs row left pointing at a workspace_id that no longer exists.
    assert (
        db_session.query(AuditLog).filter(AuditLog.workspace_id == workspace_id).count() == 0
    )
