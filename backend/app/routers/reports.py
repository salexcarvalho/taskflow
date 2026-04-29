from datetime import date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.ai import AIUsageLog
from app.models.focus import FocusSession, FocusSessionStatus
from app.models.task import Task
from app.models.user import User
from app.schemas.report import (
    AIUsageSummary,
    DashboardMetrics,
    FocusDaySummary,
    ReportsSummaryResponse,
)
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    resolve_workspace_id,
)
from app.services.task_service import ACTIVE_TASK_STATUSES, CANCELED_STATUSES

router = APIRouter(prefix="/reports", tags=["reports"])

WorkspaceIdParam = Annotated[int | None, Query(ge=1)]


def _task_count(db: Session, workspace_id: int, *criteria) -> int:
    return (
        db.query(Task)
        .filter(Task.workspace_id == workspace_id, Task.deleted_at.is_(None), *criteria)
        .count()
    )


@router.get("/summary", response_model=ReportsSummaryResponse)
def get_reports_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
    workspace_id: WorkspaceIdParam = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "task", "read")

    today = date.today()
    week_ago = datetime.now() - timedelta(days=7)
    terminal_statuses = ["done", *sorted(CANCELED_STATUSES)]

    by_status_rows = (
        db.query(Task.status, func.count(Task.id))
        .filter(Task.workspace_id == resolved_workspace_id, Task.deleted_at.is_(None))
        .group_by(Task.status)
        .all()
    )
    by_status = {status or "unknown": count for status, count in by_status_rows}

    metrics = DashboardMetrics(
        open=_task_count(db, resolved_workspace_id, Task.status.in_(sorted(ACTIVE_TASK_STATUSES))),
        in_progress=_task_count(db, resolved_workspace_id, Task.status == "in_progress"),
        review=_task_count(db, resolved_workspace_id, Task.status == "review"),
        overdue=_task_count(
            db,
            resolved_workspace_id,
            Task.due_date < today,
            Task.status.notin_(terminal_statuses),
        ),
        done_this_week=_task_count(
            db,
            resolved_workspace_id,
            Task.status == "done",
            Task.updated_at >= week_ago,
        ),
        done_total=_task_count(db, resolved_workspace_id, Task.status == "done"),
        blocked=_task_count(
            db,
            resolved_workspace_id,
            ((Task.status == "blocked") | (Task.is_blocked == 1)),
        ),
        critical=_task_count(
            db,
            resolved_workspace_id,
            Task.priority.in_(["urgent", "critical"]),
        ),
        due_today=_task_count(
            db,
            resolved_workspace_id,
            Task.due_date == today,
            Task.status.notin_(terminal_statuses),
        ),
    )

    focus_days = []
    start_day = today - timedelta(days=6)
    focus_rows = (
        db.query(FocusSession)
        .filter(
            FocusSession.workspace_id == resolved_workspace_id,
            FocusSession.user_id == current_user.id,
            FocusSession.status == FocusSessionStatus.COMPLETED.value,
            FocusSession.ended_at.is_not(None),
            FocusSession.ended_at >= datetime.combine(start_day, datetime.min.time()),
        )
        .all()
    )
    seconds_by_day: dict[str, int] = {}
    for session in focus_rows:
        key = session.ended_at.date().isoformat()
        seconds_by_day[key] = seconds_by_day.get(key, 0) + (session.total_elapsed_seconds or 0)
    for offset in range(7):
        day = start_day + timedelta(days=offset)
        focus_days.append(FocusDaySummary(date=day.isoformat(), seconds=seconds_by_day.get(day.isoformat(), 0)))

    ai_rows = (
        db.query(AIUsageLog.feature, func.count(AIUsageLog.id), func.coalesce(func.sum(AIUsageLog.estimated_cost_usd), 0))
        .filter(AIUsageLog.workspace_id == resolved_workspace_id)
        .group_by(AIUsageLog.feature)
        .all()
    )
    ai_total = sum(int(row[1] or 0) for row in ai_rows)
    ai_cost = sum(float(row[2] or 0) for row in ai_rows)
    by_feature = {row[0] or "unknown": int(row[1] or 0) for row in ai_rows}

    return ReportsSummaryResponse(
        metrics=metrics,
        by_status=by_status,
        focus_week=focus_days,
        ai_usage=AIUsageSummary(
            total_requests=ai_total,
            estimated_cost_usd=ai_cost,
            by_feature=by_feature,
        ),
    )
