from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float, Text, JSON, Index, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class AIProvider(Base):
    __tablename__ = "ai_providers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    base_url = Column(String(255), nullable=False)
    enabled = Column(Integer, default=1)
    default_model = Column(String(100))
    api_key = Column(Text)
    created_at = Column(DateTime, server_default=func.now())


class AIUsageLog(Base):
    __tablename__ = "ai_usage_logs"
    __table_args__ = (
        Index("ix_ai_usage_logs_workspace_created", "workspace_id", "created_at"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"))
    feature = Column(String(100), nullable=False)
    provider = Column(String(50), nullable=False)
    model = Column(String(100), nullable=False)
    prompt_tokens = Column(Integer)
    completion_tokens = Column(Integer)
    estimated_cost_usd = Column(Float)
    latency_ms = Column(Integer)
    status = Column(String(20), default="success")
    error_message = Column(Text)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")
    user = relationship("User", foreign_keys=[user_id])


class AIInsight(Base):
    __tablename__ = "ai_insights"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"))
    user_id = Column(Integer, ForeignKey("users.id"))
    insight_type = Column(String(50), nullable=False)
    score = Column(Float)
    payload_json = Column(JSON)
    source = Column(String(20), default="local")
    confidence = Column(Float)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")
    task = relationship("Task", foreign_keys=[task_id])
    user = relationship("User", foreign_keys=[user_id])


class WorkspaceAIBudget(Base):
    __tablename__ = "workspace_ai_budgets"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    daily_limit_usd = Column(Float, default=10.0)
    monthly_limit_usd = Column(Float, default=100.0)
    soft_limit_percent = Column(Integer, default=80)
    hard_limit_percent = Column(Integer, default=100)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace")


class WorkspaceAIUsageDaily(Base):
    __tablename__ = "workspace_ai_usage_daily"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    date = Column(String(10), nullable=False)
    total_requests = Column(Integer, default=0)
    total_tokens = Column(Integer, default=0)
    estimated_cost_usd = Column(Float, default=0.0)

    workspace = relationship("Workspace")


class PlanAIEntitlement(Base):
    __tablename__ = "plan_ai_entitlements"
    __table_args__ = (
        UniqueConstraint("plan_code", "feature", name="uq_plan_ai_entitlements_plan_feature"),
    )

    id = Column(Integer, primary_key=True, index=True)
    plan_code = Column(String(20), nullable=False)
    feature = Column(String(100), nullable=False)
    enabled = Column(Integer, default=1)
    daily_quota = Column(Integer, nullable=True)
    monthly_quota = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class AIRequest(Base):
    __tablename__ = "ai_requests"
    __table_args__ = (
        Index("ix_ai_requests_workspace_feature_created", "workspace_id", "feature", "created_at"),
        Index("ix_ai_requests_workspace_feature_hash", "workspace_id", "feature", "input_hash"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    feature = Column(String(100), nullable=False)
    input_hash = Column(String(64), nullable=False)
    status = Column(String(20), default="pending")
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")
    user = relationship("User", foreign_keys=[user_id])


class AIResponse(Base):
    __tablename__ = "ai_responses"
    __table_args__ = (
        UniqueConstraint("workspace_id", "feature", "input_hash", name="uq_ai_responses_workspace_feature_hash"),
        Index("ix_ai_responses_request_id", "request_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    request_id = Column(Integer, ForeignKey("ai_requests.id", ondelete="CASCADE"), nullable=False)
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    feature = Column(String(100), nullable=False)
    input_hash = Column(String(64), nullable=False)
    payload_json = Column(JSON, nullable=False)
    provider = Column(String(50), nullable=True)
    model = Column(String(100), nullable=True)
    prompt_tokens = Column(Integer, nullable=True)
    completion_tokens = Column(Integer, nullable=True)
    estimated_cost_usd = Column(Float, nullable=True)
    latency_ms = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    request = relationship("AIRequest")
    workspace = relationship("Workspace")
