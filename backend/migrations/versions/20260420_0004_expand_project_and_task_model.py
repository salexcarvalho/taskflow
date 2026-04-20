"""expand project and task model

Revision ID: 20260420_0004
Revises: 20260420_0003
Create Date: 2026-04-20 13:40:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260420_0004"
down_revision: Union[str, None] = "20260420_0003"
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
    if _table_exists("plans"):
        with op.batch_alter_table("plans") as batch_op:
            if not _has_column("plans", "priority"):
                batch_op.add_column(sa.Column("priority", sa.String(length=20), nullable=True, server_default="medium"))
            if not _has_column("plans", "progress_percentage"):
                batch_op.add_column(sa.Column("progress_percentage", sa.Float(), nullable=True))
            if not _has_column("plans", "tags"):
                batch_op.add_column(sa.Column("tags", sa.JSON(), nullable=True))
            if not _has_column("plans", "is_favorite"):
                batch_op.add_column(sa.Column("is_favorite", sa.Integer(), nullable=True, server_default="0"))
            if not _has_column("plans", "budget"):
                batch_op.add_column(sa.Column("budget", sa.Float(), nullable=True))
            if not _has_column("plans", "client_name"):
                batch_op.add_column(sa.Column("client_name", sa.String(length=255), nullable=True))
            if not _has_column("plans", "color"):
                batch_op.add_column(sa.Column("color", sa.String(length=20), nullable=True))
            if not _has_column("plans", "icon"):
                batch_op.add_column(sa.Column("icon", sa.String(length=80), nullable=True))

    if _table_exists("tasks"):
        with op.batch_alter_table("tasks") as batch_op:
            if not _has_column("tasks", "parent_task_id"):
                batch_op.add_column(sa.Column("parent_task_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    "fk_tasks_parent_task_id",
                    "tasks",
                    ["parent_task_id"],
                    ["id"],
                    ondelete="SET NULL",
                )
            if not _has_column("tasks", "start_date"):
                batch_op.add_column(sa.Column("start_date", sa.Date(), nullable=True))
            if not _has_column("tasks", "estimated_time_minutes"):
                batch_op.add_column(sa.Column("estimated_time_minutes", sa.Integer(), nullable=True))
            if not _has_column("tasks", "actual_time_minutes"):
                batch_op.add_column(sa.Column("actual_time_minutes", sa.Integer(), nullable=True))
            if not _has_column("tasks", "is_favorite"):
                batch_op.add_column(sa.Column("is_favorite", sa.Integer(), nullable=True, server_default="0"))
            if not _has_column("tasks", "is_blocked"):
                batch_op.add_column(sa.Column("is_blocked", sa.Integer(), nullable=True, server_default="0"))
            if not _has_column("tasks", "checklist"):
                batch_op.add_column(sa.Column("checklist", sa.JSON(), nullable=True))
            if not _has_column("tasks", "attachments"):
                batch_op.add_column(sa.Column("attachments", sa.JSON(), nullable=True))
            if not _has_column("tasks", "watcher_user_ids"):
                batch_op.add_column(sa.Column("watcher_user_ids", sa.JSON(), nullable=True))

        if not _has_index("tasks", "ix_tasks_parent_task_id"):
            op.create_index("ix_tasks_parent_task_id", "tasks", ["parent_task_id"], unique=False)

    if not _table_exists("plan_members"):
        op.create_table(
            "plan_members",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("plan_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("role", sa.String(length=30), nullable=True, server_default="member"),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["plan_id"], ["plans.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.UniqueConstraint("plan_id", "user_id", name="uq_plan_members_plan_user"),
        )
        op.create_index("ix_plan_members_plan_id", "plan_members", ["plan_id"], unique=False)


def downgrade() -> None:
    if _table_exists("plan_members"):
        if _has_index("plan_members", "ix_plan_members_plan_id"):
            op.drop_index("ix_plan_members_plan_id", table_name="plan_members")
        op.drop_table("plan_members")

    if _table_exists("tasks"):
        if _has_index("tasks", "ix_tasks_parent_task_id"):
            op.drop_index("ix_tasks_parent_task_id", table_name="tasks")

        with op.batch_alter_table("tasks") as batch_op:
            if _has_column("tasks", "watcher_user_ids"):
                batch_op.drop_column("watcher_user_ids")
            if _has_column("tasks", "attachments"):
                batch_op.drop_column("attachments")
            if _has_column("tasks", "checklist"):
                batch_op.drop_column("checklist")
            if _has_column("tasks", "is_blocked"):
                batch_op.drop_column("is_blocked")
            if _has_column("tasks", "is_favorite"):
                batch_op.drop_column("is_favorite")
            if _has_column("tasks", "actual_time_minutes"):
                batch_op.drop_column("actual_time_minutes")
            if _has_column("tasks", "estimated_time_minutes"):
                batch_op.drop_column("estimated_time_minutes")
            if _has_column("tasks", "start_date"):
                batch_op.drop_column("start_date")
            if _has_column("tasks", "parent_task_id"):
                batch_op.drop_constraint("fk_tasks_parent_task_id", type_="foreignkey")
                batch_op.drop_column("parent_task_id")

    if _table_exists("plans"):
        with op.batch_alter_table("plans") as batch_op:
            if _has_column("plans", "icon"):
                batch_op.drop_column("icon")
            if _has_column("plans", "color"):
                batch_op.drop_column("color")
            if _has_column("plans", "client_name"):
                batch_op.drop_column("client_name")
            if _has_column("plans", "budget"):
                batch_op.drop_column("budget")
            if _has_column("plans", "is_favorite"):
                batch_op.drop_column("is_favorite")
            if _has_column("plans", "tags"):
                batch_op.drop_column("tags")
            if _has_column("plans", "progress_percentage"):
                batch_op.drop_column("progress_percentage")
            if _has_column("plans", "priority"):
                batch_op.drop_column("priority")
