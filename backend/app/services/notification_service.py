from __future__ import annotations

from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
import smtplib
from typing import Optional

from sqlalchemy.orm import Session

from app.config import settings
from app.models.audit import Notification, NotificationOutbox, NotificationPreference


def get_or_create_preference(db: Session, workspace_id: int, user_id: int) -> NotificationPreference:
    pref = (
        db.query(NotificationPreference)
        .filter(
            NotificationPreference.workspace_id == workspace_id,
            NotificationPreference.user_id == user_id,
        )
        .first()
    )
    if pref:
        return pref

    pref = NotificationPreference(
        workspace_id=workspace_id,
        user_id=user_id,
        email_enabled=1,
        in_app_enabled=1,
    )
    db.add(pref)
    db.flush()
    return pref


def update_preference(
    db: Session,
    *,
    workspace_id: int,
    user_id: int,
    email_enabled: Optional[bool] = None,
    in_app_enabled: Optional[bool] = None,
    quiet_hours_start: Optional[str] = None,
    quiet_hours_end: Optional[str] = None,
) -> NotificationPreference:
    pref = get_or_create_preference(db, workspace_id, user_id)
    if email_enabled is not None:
        pref.email_enabled = 1 if email_enabled else 0
    if in_app_enabled is not None:
        pref.in_app_enabled = 1 if in_app_enabled else 0
    if quiet_hours_start is not None:
        pref.quiet_hours_start = quiet_hours_start
    if quiet_hours_end is not None:
        pref.quiet_hours_end = quiet_hours_end
    db.flush()
    return pref


def enqueue_notification(
    db: Session,
    *,
    workspace_id: int,
    user_id: int,
    event_type: str,
    title: str,
    message: str,
    notification_type: str = "info",
    dedup_key: Optional[str] = None,
) -> list[NotificationOutbox]:
    pref = get_or_create_preference(db, workspace_id, user_id)
    base_dedup_key = dedup_key or f"{event_type}:{user_id}:{title}:{message}"

    rows: list[NotificationOutbox] = []
    if pref.in_app_enabled:
        in_app_key = f"{base_dedup_key}:in_app"
        existing_in_app = (
            db.query(NotificationOutbox)
            .filter(
                NotificationOutbox.workspace_id == workspace_id,
                NotificationOutbox.user_id == user_id,
                NotificationOutbox.dedup_key == in_app_key,
            )
            .first()
        )
        if not existing_in_app:
            rows.append(
                NotificationOutbox(
                    workspace_id=workspace_id,
                    user_id=user_id,
                    channel="in_app",
                    event_type=event_type,
                    dedup_key=in_app_key,
                    payload_json={
                        "title": title,
                        "message": message,
                        "notification_type": notification_type,
                    },
                    status="pending",
                )
            )

    if pref.email_enabled:
        email_key = f"{base_dedup_key}:email"
        existing_email = (
            db.query(NotificationOutbox)
            .filter(
                NotificationOutbox.workspace_id == workspace_id,
                NotificationOutbox.user_id == user_id,
                NotificationOutbox.dedup_key == email_key,
            )
            .first()
        )
        if not existing_email:
            rows.append(
                NotificationOutbox(
                    workspace_id=workspace_id,
                    user_id=user_id,
                    channel="email",
                    event_type=event_type,
                    dedup_key=email_key,
                    payload_json={
                        "title": title,
                        "message": message,
                        "notification_type": notification_type,
                    },
                    status="pending",
                )
            )

    for row in rows:
        db.add(row)
    db.flush()
    return rows


def _send_email(recipient: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST or not settings.SMTP_FROM:
        raise RuntimeError("SMTP não configurado")

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM
    msg["To"] = recipient
    msg.set_content(body)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_TLS:
            server.starttls()
        if settings.SMTP_USER:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


def _render_email_body(*, event_type: str, title: str, message: str) -> str:
    generated_at = datetime.now(UTC).isoformat()
    return (
        "Notificação do sistema\n"
        "=====================\n\n"
        f"Evento: {event_type}\n"
        f"Título: {title}\n"
        f"Mensagem: {message}\n\n"
        f"Gerado em: {generated_at}\n"
    )


def process_outbox_batch(db: Session, *, limit: int = 50, now: Optional[datetime] = None) -> dict[str, int]:
    now = now or datetime.now(UTC).replace(tzinfo=None)
    rows = (
        db.query(NotificationOutbox)
        .filter(
            NotificationOutbox.status.in_(["pending", "failed"]),
            ((NotificationOutbox.next_retry_at.is_(None)) | (NotificationOutbox.next_retry_at <= now)),
        )
        .order_by(NotificationOutbox.created_at.asc(), NotificationOutbox.id.asc())
        .limit(limit)
        .all()
    )

    result = {"processed": 0, "sent": 0, "failed": 0, "skipped": 0}

    for row in rows:
        result["processed"] += 1
        row.status = "processing"
        row.attempts = (row.attempts or 0) + 1

        payload = row.payload_json or {}
        title = payload.get("title") or "Notificação"
        message = payload.get("message") or ""
        notification_type = payload.get("notification_type") or "info"

        try:
            if row.channel == "in_app":
                notification = Notification(
                    workspace_id=row.workspace_id,
                    user_id=row.user_id,
                    title=title,
                    message=message,
                    notification_type=notification_type,
                    is_read=0,
                )
                db.add(notification)
                db.flush()
                row.notification_id = notification.id
                row.status = "sent"
                row.last_error = None
                row.next_retry_at = None
                result["sent"] += 1

            elif row.channel == "email":
                # Busca do e-mail do usuário de forma leve via join implícito com Notification existente não é necessário.
                # O envio de e-mail depende da configuração SMTP de ambiente.
                from app.models.user import User

                user = db.query(User).filter(User.id == row.user_id).first()
                if not user or not user.email:
                    row.status = "failed"
                    row.last_error = "Usuário sem e-mail válido"
                    row.next_retry_at = now + timedelta(minutes=15)
                    result["failed"] += 1
                    continue

                email_body = _render_email_body(
                    event_type=row.event_type,
                    title=title,
                    message=message,
                )
                _send_email(user.email, title, email_body)
                row.status = "sent"
                row.last_error = None
                row.next_retry_at = None
                result["sent"] += 1
            else:
                row.status = "failed"
                row.last_error = f"Canal inválido: {row.channel}"
                row.next_retry_at = now + timedelta(minutes=15)
                result["failed"] += 1

        except Exception as exc:  # noqa: BLE001
            row.status = "failed"
            row.last_error = str(exc)
            delay_minutes = min(60, 5 * (row.attempts or 1))
            row.next_retry_at = now + timedelta(minutes=delay_minutes)
            result["failed"] += 1

    db.flush()
    return result


def process_outbox_for_workspace(
    db: Session,
    *,
    workspace_id: int,
    limit: int = 50,
    now: Optional[datetime] = None,
) -> dict[str, int]:
    now = now or datetime.now(UTC).replace(tzinfo=None)
    rows = (
        db.query(NotificationOutbox)
        .filter(
            NotificationOutbox.workspace_id == workspace_id,
            NotificationOutbox.status.in_(["pending", "failed"]),
            ((NotificationOutbox.next_retry_at.is_(None)) | (NotificationOutbox.next_retry_at <= now)),
        )
        .order_by(NotificationOutbox.created_at.asc(), NotificationOutbox.id.asc())
        .limit(limit)
        .all()
    )

    result = {"processed": 0, "sent": 0, "failed": 0, "skipped": 0}

    for row in rows:
        result["processed"] += 1
        row.status = "processing"
        row.attempts = (row.attempts or 0) + 1

        payload = row.payload_json or {}
        title = payload.get("title") or "Notificação"
        message = payload.get("message") or ""
        notification_type = payload.get("notification_type") or "info"

        try:
            if row.channel == "in_app":
                notification = Notification(
                    workspace_id=row.workspace_id,
                    user_id=row.user_id,
                    title=title,
                    message=message,
                    notification_type=notification_type,
                    is_read=0,
                )
                db.add(notification)
                db.flush()
                row.notification_id = notification.id
                row.status = "sent"
                row.last_error = None
                row.next_retry_at = None
                result["sent"] += 1

            elif row.channel == "email":
                from app.models.user import User

                user = db.query(User).filter(User.id == row.user_id).first()
                if not user or not user.email:
                    row.status = "failed"
                    row.last_error = "Usuário sem e-mail válido"
                    row.next_retry_at = now + timedelta(minutes=15)
                    result["failed"] += 1
                    continue

                email_body = _render_email_body(
                    event_type=row.event_type,
                    title=title,
                    message=message,
                )
                _send_email(user.email, title, email_body)
                row.status = "sent"
                row.last_error = None
                row.next_retry_at = None
                result["sent"] += 1
            else:
                row.status = "failed"
                row.last_error = f"Canal inválido: {row.channel}"
                row.next_retry_at = now + timedelta(minutes=15)
                result["failed"] += 1

        except Exception as exc:  # noqa: BLE001
            row.status = "failed"
            row.last_error = str(exc)
            delay_minutes = min(60, 5 * (row.attempts or 1))
            row.next_retry_at = now + timedelta(minutes=delay_minutes)
            result["failed"] += 1

    db.flush()
    return result


def get_outbox_stats(db: Session, *, workspace_id: int) -> dict:
    rows = (
        db.query(NotificationOutbox)
        .filter(NotificationOutbox.workspace_id == workspace_id)
        .all()
    )
    by_status = {
        "pending": 0,
        "processing": 0,
        "sent": 0,
        "failed": 0,
    }
    for row in rows:
        if row.status in by_status:
            by_status[row.status] += 1

    recent_failures = [
        {
            "id": row.id,
            "channel": row.channel,
            "event_type": row.event_type,
            "attempts": row.attempts,
            "last_error": row.last_error,
            "updated_at": row.updated_at,
        }
        for row in rows
        if row.status == "failed"
    ]
    recent_failures = sorted(
        recent_failures,
        key=lambda item: item["updated_at"] or datetime.min,
        reverse=True,
    )[:20]

    return {
        "workspace_id": workspace_id,
        "totals": {
            "all": len(rows),
            **by_status,
        },
        "recent_failures": recent_failures,
    }
