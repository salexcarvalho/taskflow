from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    ForeignKey,
    JSON,
    Index,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_workspace_status", "workspace_id", "status"),
        Index(
            "ix_tasks_workspace_assignee_status",
            "workspace_id",
            "assignee_id",
            "status",
        ),
        Index("ix_tasks_workspace_due_date", "workspace_id", "due_date"),
        Index("ix_tasks_parent_task_id", "parent_task_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    board_id = Column(Integer, ForeignKey("boards.id"), nullable=False)
    column_id = Column(Integer, ForeignKey("board_columns.id"), nullable=False)
    assignee_id = Column(Integer, ForeignKey("users.id"))
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    parent_task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True)
    priority = Column(String(20), default="medium")
    status = Column(String(20), default="open")
    position = Column(Integer, default=0)
    due_date = Column(Date)
    start_date = Column(Date)
    estimated_time_minutes = Column(Integer, nullable=True)
    actual_time_minutes = Column(Integer, nullable=True)
    is_favorite = Column(Integer, default=0)
    is_blocked = Column(Integer, default=0)
    tags = Column(JSON, default=list)
    checklist = Column(JSON, default=list)
    attachments = Column(JSON, default=list)
    watcher_user_ids = Column(JSON, default=list)
    project_id = Column(
        Integer, ForeignKey("plans.id", ondelete="SET NULL"), nullable=True
    )
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    deleted_at = Column(DateTime)

    workspace = relationship("Workspace", back_populates="tasks")
    board = relationship("Board", back_populates="tasks")
    column = relationship("BoardColumn", back_populates="tasks")
    assignee = relationship(
        "User", back_populates="assigned_tasks", foreign_keys=[assignee_id]
    )
    reporter = relationship(
        "User", back_populates="reported_tasks", foreign_keys=[reporter_id]
    )
    project = relationship("Plan", foreign_keys=[project_id])
    parent_task = relationship("Task", remote_side=[id], backref="subtasks")
    history = relationship(
        "TaskHistory", back_populates="task", cascade="all, delete-orphan"
    )
    comments = relationship(
        "TaskComment", back_populates="task", cascade="all, delete-orphan"
    )
    test_metadata = relationship(
        "TaskTestMetadata",
        back_populates="task",
        uselist=False,
        cascade="all, delete-orphan",
    )

    @property
    def assignee_name(self) -> str | None:
        return self.assignee.name if self.assignee else None

    @property
    def assignee_avatar_url(self) -> str | None:
        return self.assignee.avatar_url if self.assignee else None


class TaskHistory(Base):
    __tablename__ = "task_history"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(
        Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(Integer, ForeignKey("users.id"))
    field = Column(String(50), nullable=False)
    old_value = Column(Text)
    new_value = Column(Text)
    changed_at = Column(DateTime, server_default=func.now())

    task = relationship("Task", back_populates="history")


class TaskComment(Base):
    __tablename__ = "task_comments"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(
        Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    task = relationship("Task", back_populates="comments")
