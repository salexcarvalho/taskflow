from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.audit import Notification
from app.models.user import User
from app.schemas.audit import (
    NotificationEnqueueRequest,
    NotificationListResponse,
    NotificationMarkAllReadResponse,
    NotificationPreferenceResponse,
    NotificationPreferenceUpdate,
    NotificationProcessResponse,
    NotificationResponse,
)
from app.services.authorization_service import (
    get_current_user_dep,
    is_platform_admin,
    require_permission,
    resolve_workspace_id,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import (
    enqueue_notification,
    get_outbox_stats,
    get_or_create_preference,
    process_outbox_for_workspace,
    update_preference,
)

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


@router.get("/preferences", response_model=NotificationPreferenceResponse)
def get_notification_preferences(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "read")

    pref = get_or_create_preference(db, resolved_workspace_id, current_user.id)
    db.commit()

    return NotificationPreferenceResponse(
        workspace_id=pref.workspace_id,
        user_id=pref.user_id,
        email_enabled=bool(pref.email_enabled),
        in_app_enabled=bool(pref.in_app_enabled),
        quiet_hours_start=pref.quiet_hours_start,
        quiet_hours_end=pref.quiet_hours_end,
    )


@router.patch("/preferences", response_model=NotificationPreferenceResponse)
def update_notification_preferences(
    payload: NotificationPreferenceUpdate,
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "write")

    pref = update_preference(
        db,
        workspace_id=resolved_workspace_id,
        user_id=current_user.id,
        email_enabled=payload.email_enabled,
        in_app_enabled=payload.in_app_enabled,
        quiet_hours_start=payload.quiet_hours_start,
        quiet_hours_end=payload.quiet_hours_end,
    )
    log_audit_event(
        db,
        workspace_id=resolved_workspace_id,
        actor_user_id=current_user.id,
        action="notification.preference.updated",
        resource_type="notification_preference",
        resource_id=pref.id,
        metadata={
            "email_enabled": bool(pref.email_enabled),
            "in_app_enabled": bool(pref.in_app_enabled),
            "quiet_hours_start": pref.quiet_hours_start,
            "quiet_hours_end": pref.quiet_hours_end,
        },
    )
    db.commit()
    db.refresh(pref)

    return NotificationPreferenceResponse(
        workspace_id=pref.workspace_id,
        user_id=pref.user_id,
        email_enabled=bool(pref.email_enabled),
        in_app_enabled=bool(pref.in_app_enabled),
        quiet_hours_start=pref.quiet_hours_start,
        quiet_hours_end=pref.quiet_hours_end,
    )


@router.post("/enqueue")
def enqueue_notification_item(
    payload: NotificationEnqueueRequest,
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "notification", "write")

    target_user_id = payload.user_id or current_user.id
    if not is_platform_admin(current_user) and target_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sem permissão para enfileirar notificação para outro usuário",
        )

    rows = enqueue_notification(
        db,
        workspace_id=resolved_workspace_id,
        user_id=target_user_id,
        event_type=payload.event_type,
        title=payload.title,
        message=payload.message,
        notification_type=payload.notification_type,
        dedup_key=payload.dedup_key,
    )
    for row in rows:
        log_audit_event(
            db,
            workspace_id=resolved_workspace_id,
            actor_user_id=current_user.id,
            action="notification.enqueued",
            resource_type="notification_outbox",
            resource_id=row.id,
            metadata={
                "target_user_id": target_user_id,
                "event_type": payload.event_type,
                "channel": row.channel,
            },
        )
    db.commit()

    return {
        "queued": len(rows),
        "channels": [row.channel for row in rows],
    }


@router.post("/outbox/process", response_model=NotificationProcessResponse)
def process_notification_outbox(
    workspace_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "workspace_members", "manage")

    result = process_outbox_for_workspace(
        db,
        workspace_id=resolved_workspace_id,
        limit=limit,
    )
    log_audit_event(
        db,
        workspace_id=resolved_workspace_id,
        actor_user_id=current_user.id,
        action="notification.outbox.processed",
        resource_type="notification_outbox",
        resource_id=resolved_workspace_id,
        metadata=result,
    )
    db.commit()
    return NotificationProcessResponse(**result)


@router.get("/outbox/stats")
def get_notification_outbox_stats(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "workspace_members", "manage")
    return get_outbox_stats(db, workspace_id=resolved_workspace_id)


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
        notification.read_at = _now_utc_naive()
        log_audit_event(
            db,
            workspace_id=resolved_workspace_id,
            actor_user_id=current_user.id,
            action="notification.marked_read",
            resource_type="notification",
            resource_id=notification.id,
            metadata={"notification_user_id": notification.user_id},
        )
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
        {"is_read": 1, "read_at": _now_utc_naive()},
        synchronize_session=False,
    )
    log_audit_event(
        db,
        workspace_id=resolved_workspace_id,
        actor_user_id=current_user.id,
        action="notification.mark_all_read",
        resource_type="notification",
        resource_id=resolved_workspace_id,
        metadata={"updated": updated},
    )
    db.commit()

    return NotificationMarkAllReadResponse(updated=updated)
