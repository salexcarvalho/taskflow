from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Annotated

from app.database import get_db
from app.schemas.report import DashboardResponse, DashboardMetrics, RecentTask, UserPlan
from app.models.user import User
from app.models.task import Task
from app.models.plan import Plan, PlanTask
from app.models.focus import FocusSession
from app.services.authorization_service import get_current_user_dep
from app.services.authorization_service import require_permission, resolve_workspace_id
from app.services.task_service import ACTIVE_TASK_STATUSES, CANCELED_STATUSES

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

WorkspaceIdParam = Annotated[int | None, Query(ge=1)]
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user_dep)]


@router.get("", response_model=DashboardResponse)
def get_dashboard(
    db: DbSession,
    current_user: CurrentUser,
    workspace_id: WorkspaceIdParam = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "task", "read")

    open_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status.in_(sorted(ACTIVE_TASK_STATUSES)),
            Task.deleted_at.is_(None),
        )
        .count()
    )

    in_progress_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status == "in_progress",
            Task.deleted_at.is_(None),
        )
        .count()
    )

    review_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status == "review",
            Task.deleted_at.is_(None),
        )
        .count()
    )

    today = datetime.now().date()
    due_today_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.due_date == today,
            Task.status.notin_(["done", *sorted(CANCELED_STATUSES)]),
            Task.deleted_at.is_(None),
        )
        .count()
    )

    overdue_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.due_date < today,
            Task.status.notin_(["done", *sorted(CANCELED_STATUSES)]),
            Task.deleted_at.is_(None),
        )
        .count()
    )

    week_ago = datetime.now() - timedelta(days=7)
    done_week = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status == "done",
            Task.updated_at >= week_ago,
            Task.deleted_at.is_(None),
        )
        .count()
    )

    done_total = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status == "done",
            Task.deleted_at.is_(None),
        )
        .count()
    )

    blocked_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            or_(Task.status == "blocked", Task.is_blocked == 1),
            Task.deleted_at.is_(None),
        )
        .count()
    )

    critical_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.priority.in_(["urgent", "critical"]),
            Task.deleted_at.is_(None),
        )
        .count()
    )

    recent_tasks = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.deleted_at.is_(None),
        )
        .order_by(Task.updated_at.desc())
        .limit(5)
        .all()
    )

    running_tasks = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.status == "in_progress",
            Task.deleted_at.is_(None),
        )
        .order_by(Task.updated_at.desc())
        .limit(5)
        .all()
    )

    overdue_tasks = (
        db.query(Task)
        .filter(
            Task.workspace_id == resolved_workspace_id,
            Task.due_date < today,
            Task.status.notin_(["done", *sorted(CANCELED_STATUSES)]),
            Task.deleted_at.is_(None),
        )
        .order_by(Task.due_date.asc())
        .limit(5)
        .all()
    )

    focus_today_seconds = (
        db.query(FocusSession)
        .filter(
            FocusSession.workspace_id == resolved_workspace_id,
            FocusSession.user_id == current_user.id,
            FocusSession.status == "completed",
            FocusSession.ended_at.is_not(None),
            FocusSession.ended_at >= datetime.combine(today, datetime.min.time()),
        )
        .all()
    )
    focus_today_total = sum((session.total_elapsed_seconds or 0) for session in focus_today_seconds)

    plans = (
        db.query(Plan)
        .filter(Plan.workspace_id == resolved_workspace_id)
        .all()
    )
    plan_list = []
    for plan in plans[:5]:
        plan_tasks = db.query(PlanTask).filter(PlanTask.plan_id == plan.id).all()
        total = len(plan_tasks)
        done = 0
        for pt in plan_tasks:
            task = db.query(Task).filter(Task.id == pt.task_id).first()
            if task and task.status == "done":
                done += 1
        progress = (done / total * 100) if total > 0 else 0
        plan_list.append(UserPlan(id=plan.id, title=plan.title, progress=progress))

    return DashboardResponse(
        metrics=DashboardMetrics(
            open=open_count,
            in_progress=in_progress_count,
            review=review_count,
            overdue=overdue_count,
            done_this_week=done_week,
            done_total=done_total,
            blocked=blocked_count,
            critical=critical_count,
            due_today=due_today_count,
        ),
        recent_tasks=[
            RecentTask(id=t.id, title=t.title, status=t.status, priority=t.priority)
            for t in recent_tasks
        ],
        my_plans=plan_list,
        running_tasks=[
            RecentTask(id=t.id, title=t.title, status=t.status, priority=t.priority)
            for t in running_tasks
        ],
        overdue_tasks=[
            RecentTask(id=t.id, title=t.title, status=t.status, priority=t.priority)
            for t in overdue_tasks
        ],
        focus_today_seconds=focus_today_total,
    )
