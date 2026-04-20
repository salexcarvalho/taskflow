from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional


class FocusSessionCreate(BaseModel):
    task_id: int


class FocusSessionResponse(BaseModel):
    id: int
    workspace_id: int
    user_id: int
    task_id: int
    status: str
    started_at: Optional[datetime]
    paused_at: Optional[datetime]
    resumed_at: Optional[datetime]
    ended_at: Optional[datetime]
    total_elapsed_seconds: int
    last_alert_minute: int
    created_at: datetime

    class Config:
        from_attributes = True


class FocusSessionEventResponse(BaseModel):
    id: int
    focus_session_id: int
    event_type: str
    event_at: datetime
    payload_json: Optional[dict] = None


class FocusSessionHistoryResponse(BaseModel):
    items: list[FocusSessionResponse]
    total: int
    page: int
    limit: int
    pages: int
