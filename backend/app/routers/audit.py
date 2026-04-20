from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import String, cast, func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.audit import AuditLogListResponse, AuditLogResponse
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    resolve_workspace_id,
)

router = APIRouter(prefix="/audit", tags=["audit"])


def _contains_ci(column, value: str):
    pattern = f"%{value.strip().lower()}%"
    return func.lower(column).like(pattern)


@router.get("/logs", response_model=AuditLogListResponse)
def list_audit_logs(
    workspace_id: int | None = Query(default=None, ge=1),
    action: str | None = None,
    action_search: str | None = None,
    resource_type: str | None = None,
    resource_type_search: str | None = None,
    actor_user_id: int | None = Query(default=None, ge=1),
    resource_id: int | None = Query(default=None, ge=1),
    q: str | None = None,
    from_date: datetime | None = None,
    to_date: datetime | None = None,
    order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "audit", "read")

    query = db.query(AuditLog).filter(AuditLog.workspace_id == resolved_workspace_id)
    if action:
        query = query.filter(AuditLog.action == action)
    if action_search:
        query = query.filter(_contains_ci(AuditLog.action, action_search))
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if resource_type_search:
        query = query.filter(_contains_ci(AuditLog.resource_type, resource_type_search))
    if actor_user_id:
        query = query.filter(AuditLog.actor_user_id == actor_user_id)
    if resource_id:
        query = query.filter(AuditLog.resource_id == resource_id)
    if from_date:
        query = query.filter(AuditLog.created_at >= from_date)
    if to_date:
        query = query.filter(AuditLog.created_at <= to_date)
    if q:
        query = query.filter(
            or_(
                _contains_ci(AuditLog.action, q),
                _contains_ci(AuditLog.resource_type, q),
                cast(AuditLog.resource_id, String).like(f"%{q.strip()}%"),
                _contains_ci(cast(AuditLog.metadata_json, String), q),
            )
        )

    total = query.count()
    pages = (total + limit - 1) // limit
    order_by = AuditLog.created_at.asc() if order == "asc" else AuditLog.created_at.desc()
    logs = query.order_by(order_by).offset((page - 1) * limit).limit(limit).all()

    return AuditLogListResponse(
        items=[AuditLogResponse.model_validate(log) for log in logs],
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


@router.get("/logs/meta")
def list_audit_logs_meta(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "audit", "read")

    base = db.query(AuditLog).filter(AuditLog.workspace_id == resolved_workspace_id)
    actions = [
        row[0]
        for row in base.with_entities(AuditLog.action)
        .group_by(AuditLog.action)
        .order_by(AuditLog.action.asc())
        .all()
        if row[0]
    ]
    resource_types = [
        row[0]
        for row in base.with_entities(AuditLog.resource_type)
        .group_by(AuditLog.resource_type)
        .order_by(AuditLog.resource_type.asc())
        .all()
        if row[0]
    ]
    actor_user_ids = [
        row[0]
        for row in base.with_entities(AuditLog.actor_user_id)
        .group_by(AuditLog.actor_user_id)
        .order_by(AuditLog.actor_user_id.asc())
        .all()
        if row[0]
    ]

    return {
        "actions": actions,
        "resource_types": resource_types,
        "actor_user_ids": actor_user_ids,
    }
