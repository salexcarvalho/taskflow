from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base
import enum


class FocusSessionStatus(str, enum.Enum):
    RUNNING = "running"
    PAUSED = "paused"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class FocusSession(Base):
    __tablename__ = "focus_sessions"
    __table_args__ = (
        Index("ix_focus_sessions_workspace_user_status", "workspace_id", "user_id", "status"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), default=FocusSessionStatus.RUNNING.value)
    started_at = Column(DateTime, server_default=func.now())
    paused_at = Column(DateTime)
    resumed_at = Column(DateTime)
    ended_at = Column(DateTime)
    total_elapsed_seconds = Column(Integer, default=0)
    last_alert_minute = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace")
    user = relationship("User")
    task = relationship("Task")
    events = relationship(
        "FocusSessionEvent", back_populates="session", cascade="all, delete-orphan"
    )


class FocusSessionEvent(Base):
    __tablename__ = "focus_session_events"

    id = Column(Integer, primary_key=True, index=True)
    focus_session_id = Column(
        Integer, ForeignKey("focus_sessions.id", ondelete="CASCADE"), nullable=False
    )
    event_type = Column(String(50), nullable=False)
    event_at = Column(DateTime, server_default=func.now())
    payload_json = Column(JSON)

    session = relationship("FocusSession", back_populates="events")
