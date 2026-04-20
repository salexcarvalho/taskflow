from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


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


class NotificationPreferenceResponse(BaseModel):
    workspace_id: int
    user_id: int
    email_enabled: bool
    in_app_enabled: bool
    quiet_hours_start: str | None = None
    quiet_hours_end: str | None = None


class NotificationPreferenceUpdate(BaseModel):
    email_enabled: bool | None = None
    in_app_enabled: bool | None = None
    quiet_hours_start: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    quiet_hours_end: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


class NotificationEnqueueRequest(BaseModel):
    user_id: int | None = Field(default=None, ge=1)
    title: str = Field(..., min_length=1, max_length=255)
    message: str = Field(..., min_length=1)
    notification_type: str = Field(default="info", max_length=50)
    event_type: str = Field(default="generic", max_length=100)
    dedup_key: str | None = Field(default=None, max_length=255)


class NotificationProcessResponse(BaseModel):
    processed: int
    sent: int
    failed: int
    skipped: int
