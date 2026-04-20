from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float, Text, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base
import enum


class PlanCode(str, enum.Enum):
    FREE = "free"
    PRO = "pro"
    BUSINESS = "business"


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "active"
    PAST_DUE = "past_due"
    CANCELLED = "cancelled"
    TRIALING = "trialing"


class WorkspacePlan(Base):
    __tablename__ = "workspace_plans"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id"), unique=True, nullable=False
    )
    plan_code = Column(String(20), default=PlanCode.FREE.value)
    status = Column(String(20), default=SubscriptionStatus.ACTIVE.value)
    monthly_price_usd = Column(Float, default=0.0)
    currency = Column(String(10), default="BRL")
    billing_email = Column(String(255))
    stripe_customer_id = Column(String(255), nullable=True, index=True)
    stripe_subscription_id = Column(String(255), nullable=True, index=True)
    stripe_price_id = Column(String(255), nullable=True)
    is_blocked = Column(Integer, default=0)
    blocked_reason = Column(String(255), nullable=True)
    trial_started_at = Column(DateTime)
    trial_ends_at = Column(DateTime)
    current_period_start = Column(DateTime)
    current_period_end = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace")


class PlanEntitlement(Base):
    __tablename__ = "plan_entitlements"

    id = Column(Integer, primary_key=True, index=True)
    plan_code = Column(String(20), nullable=False)
    feature = Column(String(50), nullable=False)
    enabled = Column(Integer, default=1)
    daily_quota = Column(Integer)
    monthly_quota = Column(Integer)
    limit_value = Column(Integer)
    created_at = Column(DateTime, server_default=func.now())


class BillingEvent(Base):
    __tablename__ = "billing_events"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False)
    event_type = Column(String(50), nullable=False)
    amount_usd = Column(Float)
    status = Column(String(20), default="pending")
    metadata_json = Column(JSON)
    external_event_id = Column(String(255), nullable=True, index=True)
    processed_at = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")


class SubscriptionLimit(Base):
    __tablename__ = "subscription_limits"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False)
    resource_type = Column(String(50), nullable=False)
    current_value = Column(Integer, default=0)
    limit_value = Column(Integer)
    reset_at = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")
