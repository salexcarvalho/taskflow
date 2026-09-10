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


class BillingCatalogPlan(Base):
    __tablename__ = "billing_catalog_plans"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), nullable=False, unique=True, index=True)
    name = Column(String(80), nullable=False)
    description = Column(Text, nullable=True)
    monthly_price_brl = Column(Float, nullable=True)
    annual_price_brl = Column(Float, nullable=True)
    max_workspaces = Column(Integer, nullable=True)
    max_members = Column(Integer, nullable=True)
    storage_gb = Column(Integer, nullable=True)
    badge = Column(String(80), nullable=True)
    button_label = Column(String(80), nullable=True)
    stripe_price_id = Column(String(255), nullable=True)
    highlight = Column(Integer, default=0)
    contact_sales = Column(Integer, default=0)
    is_active = Column(Integer, default=1)
    sort_order = Column(Integer, default=0)
    features = Column(JSON, nullable=False)
    absent_features = Column(JSON, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class WorkspacePlan(Base):
    __tablename__ = "workspace_plans"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), unique=True, nullable=False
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
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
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
    workspace_id = Column(Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False)
    resource_type = Column(String(50), nullable=False)
    current_value = Column(Integer, default=0)
    limit_value = Column(Integer)
    reset_at = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace")
