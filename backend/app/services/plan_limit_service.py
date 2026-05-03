from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai import WorkspaceAIUsageDaily
from app.models.billing import SubscriptionLimit, WorkspacePlan
from app.models.focus import FocusSession
from app.models.task import Task
from app.models.workspace import MemberStatus, WorkspaceInvitation, WorkspaceMember

PLAN_LIMITS = {
    "free": {
        "members": 3,
        "workspaces": 1,
        "tasks": 100,
        "focus_sessions_per_day": 5,
        "ai_requests_per_day": 10,
    },
    "pro": {
        "members": 10,
        "workspaces": 3,
        "tasks": 1000,
        "focus_sessions_per_day": 50,
        "ai_requests_per_day": 100,
    },
    "business": {
        "members": 50,
        "workspaces": 10,
        "tasks": 10000,
        "focus_sessions_per_day": 500,
        "ai_requests_per_day": 1000,
    },
}


def _today_utc_date_str() -> str:
    return datetime.now(UTC).date().isoformat()


def get_plan_code(db: Session, workspace_id: int) -> str:
    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    if not subscription:
        return "free"
    if subscription.status not in {"active", "trialing"} or subscription.is_blocked:
        return "free"
    return subscription.plan_code or "free"


def get_limit_value(db: Session, workspace_id: int, resource_type: str) -> int:
    plan_code = get_plan_code(db, workspace_id)
    return PLAN_LIMITS.get(plan_code, PLAN_LIMITS["free"]).get(resource_type, 0)


def get_current_usage(db: Session, workspace_id: int, resource_type: str) -> int:
    if resource_type == "members":
        active_members = (
            db.query(WorkspaceMember)
            .filter(
                WorkspaceMember.workspace_id == workspace_id,
                WorkspaceMember.status == MemberStatus.ACTIVE.value,
            )
            .count()
        )
        pending_invites = (
            db.query(WorkspaceInvitation)
            .filter(
                WorkspaceInvitation.workspace_id == workspace_id,
                WorkspaceInvitation.status == "pending",
            )
            .count()
        )
        return active_members + pending_invites

    if resource_type == "tasks":
        return (
            db.query(Task)
            .filter(
                Task.workspace_id == workspace_id,
                Task.deleted_at.is_(None),
            )
            .count()
        )

    if resource_type == "focus_sessions_per_day":
        today = datetime.now(UTC).date()
        return (
            db.query(FocusSession)
            .filter(
                FocusSession.workspace_id == workspace_id,
                func.date(FocusSession.created_at) == today,
            )
            .count()
        )

    if resource_type == "ai_requests_per_day":
        today = _today_utc_date_str()
        usage = (
            db.query(WorkspaceAIUsageDaily)
            .filter(
                WorkspaceAIUsageDaily.workspace_id == workspace_id,
                WorkspaceAIUsageDaily.date == today,
            )
            .first()
        )
        return usage.total_requests if usage else 0

    return 0


def enforce_limit_or_raise(
    db: Session,
    *,
    workspace_id: int,
    resource_type: str,
    detail: str,
) -> None:
    limit_value = get_limit_value(db, workspace_id, resource_type)
    if limit_value <= 0:
        return

    current_usage = get_current_usage(db, workspace_id, resource_type)
    if current_usage >= limit_value:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=detail,
        )


def sync_subscription_limit(
    db: Session,
    *,
    workspace_id: int,
    resource_type: str,
) -> SubscriptionLimit:
    current_value = get_current_usage(db, workspace_id, resource_type)
    limit_value = get_limit_value(db, workspace_id, resource_type)
    row = (
        db.query(SubscriptionLimit)
        .filter(
            SubscriptionLimit.workspace_id == workspace_id,
            SubscriptionLimit.resource_type == resource_type,
        )
        .first()
    )
    if not row:
        row = SubscriptionLimit(
            workspace_id=workspace_id,
            resource_type=resource_type,
        )
        db.add(row)

    row.current_value = current_value
    row.limit_value = limit_value
    if resource_type.endswith("_per_day"):
        row.reset_at = datetime.now(UTC).replace(hour=23, minute=59, second=59, microsecond=0)
    db.flush()
    return row
