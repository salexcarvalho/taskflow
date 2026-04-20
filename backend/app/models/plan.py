from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    ForeignKey,
    UniqueConstraint,
    Index,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Plan(Base):
    __tablename__ = "plans"
    __table_args__ = (Index("ix_plans_workspace_id", "workspace_id"),)

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(20), default="draft")
    start_date = Column(Date)
    end_date = Column(Date)
    is_default = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace", back_populates="plans")
    owner = relationship("User")
    objectives = relationship(
        "PlanObjective",
        back_populates="plan",
        cascade="all, delete-orphan",
        order_by="PlanObjective.position",
    )
    plan_tasks = relationship(
        "PlanTask", back_populates="plan", cascade="all, delete-orphan"
    )


class PlanObjective(Base):
    __tablename__ = "plan_objectives"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), nullable=False
    )
    title = Column(String(255), nullable=False)
    description = Column(Text)
    status = Column(String(20), default="pending")
    position = Column(Integer, default=0)

    plan = relationship("Plan", back_populates="objectives")


class PlanTask(Base):
    __tablename__ = "plan_tasks"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(
        Integer, ForeignKey("plans.id", ondelete="CASCADE"), nullable=False
    )
    task_id = Column(
        Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False
    )
    added_at = Column(DateTime, server_default=func.now())

    plan = relationship("Plan", back_populates="plan_tasks")

    __table_args__ = (
        UniqueConstraint("plan_id", "task_id", name="uq_plan_tasks_plan_task"),
        {"sqlite_autoincrement": True},
    )
