from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models.audit import AuditLog


def log_audit_event(
    db: Session,
    *,
    workspace_id: int,
    actor_user_id: Optional[int],
    action: str,
    resource_type: str,
    resource_id: int,
    metadata: Optional[dict[str, Any]] = None,
) -> None:
    entry = AuditLog(
        workspace_id=workspace_id,
        actor_user_id=actor_user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata_json=metadata or {},
    )
    db.add(entry)
