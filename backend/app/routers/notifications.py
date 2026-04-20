from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.audit import Notification
from app.models.user import User
from app.schemas.audit import (
    NotificationListResponse,
    NotificationMarkAllReadResponse,
    NotificationResponse,
)
from app.services.authorization_service import (
    get_current_user_dep,
    is_platform_admin,
    require_permission,
    resolve_workspace_id,
)

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    workspace_id: int | None = Query(default=None, ge=1),
    user_id: int | None = Query(default=None, ge=1),
    unread_only: bool = False,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "read")

    query = db.query(Notification).filter(Notification.workspace_id == resolved_workspace_id)

    if is_platform_admin(current_user):
        if user_id:
            query = query.filter(Notification.user_id == user_id)
    else:
        query = query.filter(Notification.user_id == current_user.id)

    if unread_only:
        query = query.filter(Notification.is_read == 0)

    total = query.count()
    pages = (total + limit - 1) // limit
    items = (
        query.order_by(Notification.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    unread_count = (
        db.query(Notification)
        .filter(
            Notification.workspace_id == resolved_workspace_id,
            Notification.user_id == (user_id if (is_platform_admin(current_user) and user_id) else current_user.id),
            Notification.is_read == 0,
        )
        .count()
    )

    return NotificationListResponse(
        items=[NotificationResponse.model_validate(item) for item in items],
        total=total,
        page=page,
        limit=limit,
        pages=pages,
        unread_count=unread_count,
    )


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: int,
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "write")

    notification = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.workspace_id == resolved_workspace_id,
        )
        .first()
    )
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notificação não encontrada",
        )

    if not is_platform_admin(current_user) and notification.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sem permissão para alterar esta notificação",
        )

    if notification.is_read == 0:
        notification.is_read = 1
        notification.read_at = datetime.utcnow()
        db.commit()
        db.refresh(notification)

    return NotificationResponse.model_validate(notification)


@router.post("/mark-all-read", response_model=NotificationMarkAllReadResponse)
def mark_all_notifications_read(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "write")

    query = db.query(Notification).filter(
        Notification.workspace_id == resolved_workspace_id,
        Notification.user_id == current_user.id,
        Notification.is_read == 0,
    )
    updated = query.update(
        {"is_read": 1, "read_at": datetime.utcnow()},
        synchronize_session=False,
    )
    db.commit()

    return NotificationMarkAllReadResponse(updated=updated)
