"""hardening billing and notifications

Revision ID: 20260420_0003
Revises: 20260420_0002
Create Date: 2026-04-20 10:30:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260420_0003"
down_revision: Union[str, None] = "20260420_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def _has_column(table_name: str, column_name: str) -> bool:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return False
    return column_name in {c["name"] for c in inspector.get_columns(table_name)}


def _has_index(table_name: str, index_name: str) -> bool:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return False
    indexes = inspector.get_indexes(table_name)
    return any(i.get("name") == index_name for i in indexes)


def upgrade() -> None:
    if _table_exists("workspace_plans"):
        with op.batch_alter_table("workspace_plans") as batch_op:
            if not _has_column("workspace_plans", "currency"):
                batch_op.add_column(sa.Column("currency", sa.String(length=10), nullable=True, server_default="BRL"))
            if not _has_column("workspace_plans", "stripe_customer_id"):
                batch_op.add_column(sa.Column("stripe_customer_id", sa.String(length=255), nullable=True))
            if not _has_column("workspace_plans", "stripe_subscription_id"):
                batch_op.add_column(sa.Column("stripe_subscription_id", sa.String(length=255), nullable=True))
            if not _has_column("workspace_plans", "stripe_price_id"):
                batch_op.add_column(sa.Column("stripe_price_id", sa.String(length=255), nullable=True))
            if not _has_column("workspace_plans", "is_blocked"):
                batch_op.add_column(sa.Column("is_blocked", sa.Integer(), nullable=True, server_default="0"))
            if not _has_column("workspace_plans", "blocked_reason"):
                batch_op.add_column(sa.Column("blocked_reason", sa.String(length=255), nullable=True))

        if not _has_index("workspace_plans", "ix_workspace_plans_stripe_customer_id"):
            op.create_index("ix_workspace_plans_stripe_customer_id", "workspace_plans", ["stripe_customer_id"], unique=False)
        if not _has_index("workspace_plans", "ix_workspace_plans_stripe_subscription_id"):
            op.create_index("ix_workspace_plans_stripe_subscription_id", "workspace_plans", ["stripe_subscription_id"], unique=False)

    if _table_exists("billing_events"):
        with op.batch_alter_table("billing_events") as batch_op:
            if not _has_column("billing_events", "external_event_id"):
                batch_op.add_column(sa.Column("external_event_id", sa.String(length=255), nullable=True))
        if not _has_index("billing_events", "ix_billing_events_external_event_id"):
            op.create_index("ix_billing_events_external_event_id", "billing_events", ["external_event_id"], unique=False)

    if not _table_exists("notification_preferences"):
        op.create_table(
            "notification_preferences",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("workspace_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("email_enabled", sa.Integer(), nullable=True, server_default="1"),
            sa.Column("in_app_enabled", sa.Integer(), nullable=True, server_default="1"),
            sa.Column("quiet_hours_start", sa.String(length=5), nullable=True),
            sa.Column("quiet_hours_end", sa.String(length=5), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"]),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.UniqueConstraint("workspace_id", "user_id", name="uq_notification_pref_workspace_user"),
        )

    if not _table_exists("notification_outbox"):
        op.create_table(
            "notification_outbox",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("workspace_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("notification_id", sa.Integer(), nullable=True),
            sa.Column("channel", sa.String(length=20), nullable=False),
            sa.Column("event_type", sa.String(length=100), nullable=False),
            sa.Column("dedup_key", sa.String(length=255), nullable=False),
            sa.Column("payload_json", sa.JSON(), nullable=True),
            sa.Column("status", sa.String(length=20), nullable=True, server_default="pending"),
            sa.Column("attempts", sa.Integer(), nullable=True, server_default="0"),
            sa.Column("next_retry_at", sa.DateTime(), nullable=True),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"]),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.ForeignKeyConstraint(["notification_id"], ["notifications.id"]),
            sa.UniqueConstraint("workspace_id", "user_id", "dedup_key", name="uq_notification_outbox_dedup"),
        )
        op.create_index("ix_notification_outbox_dedup_key", "notification_outbox", ["dedup_key"], unique=False)

    # Hardening indexes for frequent query paths.
    if _table_exists("audit_logs") and not _has_index("audit_logs", "ix_audit_logs_workspace_created"):
        op.create_index("ix_audit_logs_workspace_created", "audit_logs", ["workspace_id", "created_at"], unique=False)

    if _table_exists("notifications") and not _has_index("notifications", "ix_notifications_user_read_created"):
        op.create_index("ix_notifications_user_read_created", "notifications", ["user_id", "is_read", "created_at"], unique=False)

    if _table_exists("focus_sessions") and not _has_index("focus_sessions", "ix_focus_sessions_workspace_user_status"):
        op.create_index("ix_focus_sessions_workspace_user_status", "focus_sessions", ["workspace_id", "user_id", "status"], unique=False)

    if _table_exists("ai_usage_logs") and not _has_index("ai_usage_logs", "ix_ai_usage_logs_workspace_created"):
        op.create_index("ix_ai_usage_logs_workspace_created", "ai_usage_logs", ["workspace_id", "created_at"], unique=False)

    if _table_exists("workspace_members") and not _has_index("workspace_members", "ix_workspace_members_workspace_status"):
        op.create_index("ix_workspace_members_workspace_status", "workspace_members", ["workspace_id", "status"], unique=False)


def downgrade() -> None:
    if _table_exists("workspace_members") and _has_index("workspace_members", "ix_workspace_members_workspace_status"):
        op.drop_index("ix_workspace_members_workspace_status", table_name="workspace_members")

    if _table_exists("ai_usage_logs") and _has_index("ai_usage_logs", "ix_ai_usage_logs_workspace_created"):
        op.drop_index("ix_ai_usage_logs_workspace_created", table_name="ai_usage_logs")

    if _table_exists("focus_sessions") and _has_index("focus_sessions", "ix_focus_sessions_workspace_user_status"):
        op.drop_index("ix_focus_sessions_workspace_user_status", table_name="focus_sessions")

    if _table_exists("notifications") and _has_index("notifications", "ix_notifications_user_read_created"):
        op.drop_index("ix_notifications_user_read_created", table_name="notifications")

    if _table_exists("audit_logs") and _has_index("audit_logs", "ix_audit_logs_workspace_created"):
        op.drop_index("ix_audit_logs_workspace_created", table_name="audit_logs")

    if _table_exists("notification_outbox"):
        if _has_index("notification_outbox", "ix_notification_outbox_dedup_key"):
            op.drop_index("ix_notification_outbox_dedup_key", table_name="notification_outbox")
        op.drop_table("notification_outbox")

    if _table_exists("notification_preferences"):
        op.drop_table("notification_preferences")

    if _table_exists("billing_events") and _has_index("billing_events", "ix_billing_events_external_event_id"):
        op.drop_index("ix_billing_events_external_event_id", table_name="billing_events")

    if _table_exists("billing_events") and _has_column("billing_events", "external_event_id"):
        with op.batch_alter_table("billing_events") as batch_op:
            batch_op.drop_column("external_event_id")

    if _table_exists("workspace_plans"):
        if _has_index("workspace_plans", "ix_workspace_plans_stripe_subscription_id"):
            op.drop_index("ix_workspace_plans_stripe_subscription_id", table_name="workspace_plans")
        if _has_index("workspace_plans", "ix_workspace_plans_stripe_customer_id"):
            op.drop_index("ix_workspace_plans_stripe_customer_id", table_name="workspace_plans")

        with op.batch_alter_table("workspace_plans") as batch_op:
            if _has_column("workspace_plans", "blocked_reason"):
                batch_op.drop_column("blocked_reason")
            if _has_column("workspace_plans", "is_blocked"):
                batch_op.drop_column("is_blocked")
            if _has_column("workspace_plans", "stripe_price_id"):
                batch_op.drop_column("stripe_price_id")
            if _has_column("workspace_plans", "stripe_subscription_id"):
                batch_op.drop_column("stripe_subscription_id")
            if _has_column("workspace_plans", "stripe_customer_id"):
                batch_op.drop_column("stripe_customer_id")
            if _has_column("workspace_plans", "currency"):
                batch_op.drop_column("currency")
