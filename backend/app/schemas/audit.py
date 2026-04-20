from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AuditLogResponse(BaseModel):
    id: int
    workspace_id: int
    actor_user_id: int
    action: str
    resource_type: str
    resource_id: int
    metadata_json: dict[str, Any] | list[Any] | str | int | float | bool | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class AuditLogListResponse(BaseModel):
    items: list[AuditLogResponse]
    total: int
    page: int
    limit: int
    pages: int


class NotificationResponse(BaseModel):
    id: int
    workspace_id: int
    user_id: int
    title: str
    message: str
    notification_type: str
    is_read: int
    read_at: datetime | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationListResponse(BaseModel):
    items: list[NotificationResponse]
    total: int
    page: int
    limit: int
    pages: int
    unread_count: int


class NotificationMarkAllReadResponse(BaseModel):
    updated: int
