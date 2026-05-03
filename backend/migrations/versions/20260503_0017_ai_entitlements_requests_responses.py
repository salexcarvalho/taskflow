"""ai entitlements requests responses

Revision ID: 20260503_0017
Revises: 20260430_0016
Create Date: 2026-05-03 12:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260503_0017"
down_revision: Union[str, None] = "20260430_0016"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def _has_index(table_name: str, index_name: str) -> bool:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return False
    return any(index.get("name") == index_name for index in inspector.get_indexes(table_name))


def upgrade() -> None:
    if not _table_exists("plan_ai_entitlements"):
        op.create_table(
            "plan_ai_entitlements",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("plan_code", sa.String(length=20), nullable=False),
            sa.Column("feature", sa.String(length=100), nullable=False),
            sa.Column("enabled", sa.Integer(), nullable=True, server_default="1"),
            sa.Column("daily_quota", sa.Integer(), nullable=True),
            sa.Column("monthly_quota", sa.Integer(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.UniqueConstraint("plan_code", "feature", name="uq_plan_ai_entitlements_plan_feature"),
        )

    if not _table_exists("ai_requests"):
        op.create_table(
            "ai_requests",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("workspace_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=True),
            sa.Column("feature", sa.String(length=100), nullable=False),
            sa.Column("input_hash", sa.String(length=64), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=True, server_default="pending"),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"]),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        )
        op.create_index(
            "ix_ai_requests_workspace_feature_created",
            "ai_requests",
            ["workspace_id", "feature", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_ai_requests_workspace_feature_hash",
            "ai_requests",
            ["workspace_id", "feature", "input_hash"],
            unique=False,
        )

    if not _table_exists("ai_responses"):
        op.create_table(
            "ai_responses",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("request_id", sa.Integer(), nullable=False),
            sa.Column("workspace_id", sa.Integer(), nullable=False),
            sa.Column("feature", sa.String(length=100), nullable=False),
            sa.Column("input_hash", sa.String(length=64), nullable=False),
            sa.Column("payload_json", sa.JSON(), nullable=False),
            sa.Column("provider", sa.String(length=50), nullable=True),
            sa.Column("model", sa.String(length=100), nullable=True),
            sa.Column("prompt_tokens", sa.Integer(), nullable=True),
            sa.Column("completion_tokens", sa.Integer(), nullable=True),
            sa.Column("estimated_cost_usd", sa.Float(), nullable=True),
            sa.Column("latency_ms", sa.Integer(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["request_id"], ["ai_requests.id"]),
            sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"]),
            sa.UniqueConstraint("workspace_id", "feature", "input_hash", name="uq_ai_responses_workspace_feature_hash"),
        )
        op.create_index("ix_ai_responses_request_id", "ai_responses", ["request_id"], unique=False)

    if _table_exists("ai_requests") and not _has_index("ai_requests", "ix_ai_requests_workspace_feature_created"):
        op.create_index(
            "ix_ai_requests_workspace_feature_created",
            "ai_requests",
            ["workspace_id", "feature", "created_at"],
            unique=False,
        )
    if _table_exists("ai_requests") and not _has_index("ai_requests", "ix_ai_requests_workspace_feature_hash"):
        op.create_index(
            "ix_ai_requests_workspace_feature_hash",
            "ai_requests",
            ["workspace_id", "feature", "input_hash"],
            unique=False,
        )
    if _table_exists("ai_responses") and not _has_index("ai_responses", "ix_ai_responses_request_id"):
        op.create_index("ix_ai_responses_request_id", "ai_responses", ["request_id"], unique=False)


def downgrade() -> None:
    if _table_exists("ai_responses"):
        if _has_index("ai_responses", "ix_ai_responses_request_id"):
            op.drop_index("ix_ai_responses_request_id", table_name="ai_responses")
        op.drop_table("ai_responses")

    if _table_exists("ai_requests"):
        if _has_index("ai_requests", "ix_ai_requests_workspace_feature_hash"):
            op.drop_index("ix_ai_requests_workspace_feature_hash", table_name="ai_requests")
        if _has_index("ai_requests", "ix_ai_requests_workspace_feature_created"):
            op.drop_index("ix_ai_requests_workspace_feature_created", table_name="ai_requests")
        op.drop_table("ai_requests")

    if _table_exists("plan_ai_entitlements"):
        op.drop_table("plan_ai_entitlements")
