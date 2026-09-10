"""add ondelete=CASCADE to workspace_id FKs on focus/audit/ai/billing tables

Revision ID: 20260706_0020
Revises: 20260706_0019
Create Date: 2026-07-06 13:00:00
"""

from typing import Sequence, Union

from alembic import op
from sqlalchemy import inspect


revision: str = "20260706_0020"
down_revision: Union[str, None] = "20260706_0019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# (table, local_column, remote_table, remote_column)
FK_TARGETS = [
    ("focus_sessions", "workspace_id", "workspaces", "id"),
    ("focus_sessions", "task_id", "tasks", "id"),
    ("ai_insights", "task_id", "tasks", "id"),
    ("audit_logs", "workspace_id", "workspaces", "id"),
    ("notifications", "workspace_id", "workspaces", "id"),
    ("notification_preferences", "workspace_id", "workspaces", "id"),
    ("notification_outbox", "workspace_id", "workspaces", "id"),
    ("ai_usage_logs", "workspace_id", "workspaces", "id"),
    ("ai_insights", "workspace_id", "workspaces", "id"),
    ("workspace_ai_budgets", "workspace_id", "workspaces", "id"),
    ("workspace_ai_usage_daily", "workspace_id", "workspaces", "id"),
    ("ai_requests", "workspace_id", "workspaces", "id"),
    ("ai_responses", "workspace_id", "workspaces", "id"),
    ("ai_responses", "request_id", "ai_requests", "id"),
    ("workspace_plans", "workspace_id", "workspaces", "id"),
    ("billing_events", "workspace_id", "workspaces", "id"),
    ("subscription_limits", "workspace_id", "workspaces", "id"),
]


def _find_fk_name(inspector, table: str, local_column: str, remote_table: str) -> str | None:
    for fk in inspector.get_foreign_keys(table):
        if (
            fk.get("referred_table") == remote_table
            and local_column in (fk.get("constrained_columns") or [])
        ):
            return fk.get("name")
    return None


def _apply(ondelete: str | None) -> None:
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == "sqlite"
    inspector = inspect(bind)

    for table, local_col, remote_table, remote_col in FK_TARGETS:
        fk_name = _find_fk_name(inspector, table, local_col, remote_table)
        if not fk_name:
            continue

        if is_sqlite:
            with op.batch_alter_table(table, recreate="always") as batch_op:
                batch_op.drop_constraint(fk_name, type_="foreignkey")
                batch_op.create_foreign_key(
                    fk_name, remote_table, [local_col], [remote_col], ondelete=ondelete
                )
        else:
            op.drop_constraint(fk_name, table, type_="foreignkey")
            op.create_foreign_key(
                fk_name, table, remote_table, [local_col], [remote_col], ondelete=ondelete
            )


def upgrade() -> None:
    _apply(ondelete="CASCADE")


def downgrade() -> None:
    _apply(ondelete=None)
