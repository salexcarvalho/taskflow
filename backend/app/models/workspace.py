from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey,
    Text,
    UniqueConstraint,
    Index,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base
import enum


class MemberRole(str, enum.Enum):
    SUPER_ADMIN = "super_admin"
    OWNER = "owner"
    ADMIN = "admin"
    MANAGER = "manager"
    MEMBER = "member"
    GUEST = "guest"


class MemberStatus(str, enum.Enum):
    INVITED = "invited"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    REMOVED = "removed"


class InvitationStatus(str, enum.Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class Workspace(Base):
    __tablename__ = "workspaces"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    cnpj = Column(String(18), nullable=True)
    legal_name = Column(String(255), nullable=True)
    billing_email = Column(String(255), nullable=True)
    phone_primary = Column(String(20), nullable=True)
    phone_secondary = Column(String(20), nullable=True)
    address_zipcode = Column(String(10), nullable=True)
    address_street = Column(String(255), nullable=True)
    address_number = Column(String(20), nullable=True)
    address_complement = Column(String(100), nullable=True)
    address_district = Column(String(100), nullable=True)
    address_city = Column(String(100), nullable=True)
    address_state = Column(String(2), nullable=True)
    branding_logo_url = Column(Text, nullable=True)
    branding_logo_light_url = Column(Text, nullable=True)
    branding_logo_dark_url = Column(Text, nullable=True)
    branding_icon_url = Column(Text, nullable=True)
    branding_primary_color = Column(String(20), nullable=True)
    branding_system_name = Column(String(255), nullable=True)
    branding_system_version = Column(String(80), nullable=True)
    theme_preference = Column(String(20), nullable=True)
    focus_timer_preferences = Column(Text, nullable=True)
    security_preferences = Column(Text, nullable=True)
    rbac_matrix = Column(Text, nullable=True)

    owner = relationship("User", foreign_keys=[owner_id])
    members = relationship(
        "WorkspaceMember", back_populates="workspace", cascade="all, delete-orphan"
    )
    invitations = relationship(
        "WorkspaceInvitation", back_populates="workspace", cascade="all, delete-orphan"
    )
    boards = relationship(
        "Board", back_populates="workspace", cascade="all, delete-orphan"
    )
    tasks = relationship(
        "Task", back_populates="workspace", cascade="all, delete-orphan"
    )
    plans = relationship(
        "Plan", back_populates="workspace", cascade="all, delete-orphan"
    )
    clients = relationship(
        "Client", back_populates="workspace", cascade="all, delete-orphan"
    )
    favorites = relationship(
        "WorkspaceFavorite", back_populates="workspace", cascade="all, delete-orphan"
    )
    focus_sessions = relationship(
        "FocusSession", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    audit_logs = relationship(
        "AuditLog", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    notifications = relationship(
        "Notification", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    notification_preferences = relationship(
        "NotificationPreference", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    notification_outbox_entries = relationship(
        "NotificationOutbox", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_usage_logs = relationship(
        "AIUsageLog", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_insights = relationship(
        "AIInsight", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_budget = relationship(
        "WorkspaceAIBudget", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_usage_daily = relationship(
        "WorkspaceAIUsageDaily", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_requests = relationship(
        "AIRequest", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    ai_responses = relationship(
        "AIResponse", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    plan_subscription = relationship(
        "WorkspacePlan", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    billing_events = relationship(
        "BillingEvent", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )
    subscription_limits = relationship(
        "SubscriptionLimit", cascade="all, delete-orphan", passive_deletes=True, overlaps="workspace"
    )


class WorkspaceMember(Base):
    __tablename__ = "workspace_members"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    role = Column(String(20), default=MemberRole.MEMBER.value)
    status = Column(String(20), default=MemberStatus.ACTIVE.value)
    invited_by = Column(Integer, ForeignKey("users.id"))
    joined_at = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace", back_populates="members")
    user = relationship("User", foreign_keys=[user_id])
    inviter = relationship("User", foreign_keys=[invited_by])
    __table_args__ = (
        UniqueConstraint("workspace_id", "user_id", name="uq_workspace_member"),
        Index("ix_workspace_members_workspace_status", "workspace_id", "status"),
    )


class WorkspaceInvitation(Base):
    __tablename__ = "workspace_invitations"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    email = Column(String(255), nullable=False, index=True)
    role = Column(String(20), default=MemberRole.MEMBER.value)
    token = Column(String(255), unique=True, nullable=False)
    status = Column(String(20), default=InvitationStatus.PENDING.value)
    invited_by = Column(Integer, ForeignKey("users.id"))
    expires_at = Column(DateTime, nullable=False)
    accepted_at = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace", back_populates="invitations")
    inviter = relationship("User", foreign_keys=[invited_by])
