"""tenantize core entities (boards, tasks, plans)

Revision ID: 20260419_0003
Revises: 20260419_0002
Create Date: 2026-04-19 00:00:03
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect, text

# revision identifiers, used by Alembic.
revision: str = "20260419_0003"
down_revision: Union[str, None] = "20260419_0002"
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
    return index_name in {idx["name"] for idx in inspector.get_indexes(table_name)}


def _ensure_workspace_id_columns():
    if _table_exists("boards") and not _has_column("boards", "workspace_id"):
        with op.batch_alter_table("boards") as batch_op:
            batch_op.add_column(sa.Column("workspace_id", sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                "fk_boards_workspace_id_workspaces",
                "workspaces",
                ["workspace_id"],
                ["id"],
                ondelete="CASCADE",
            )

    if _table_exists("tasks") and not _has_column("tasks", "workspace_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.add_column(sa.Column("workspace_id", sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                "fk_tasks_workspace_id_workspaces",
                "workspaces",
                ["workspace_id"],
                ["id"],
                ondelete="CASCADE",
            )

    if _table_exists("plans") and not _has_column("plans", "workspace_id"):
        with op.batch_alter_table("plans") as batch_op:
            batch_op.add_column(sa.Column("workspace_id", sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                "fk_plans_workspace_id_workspaces",
                "workspaces",
                ["workspace_id"],
                ["id"],
                ondelete="CASCADE",
            )


def _backfill_workspace_id():
    bind = op.get_bind()

    if _table_exists("boards") and _has_column("boards", "workspace_id"):
        bind.execute(
            text(
                """
                UPDATE boards
                SET workspace_id = (
                    SELECT wm.workspace_id
                    FROM workspace_members wm
                    WHERE wm.user_id = boards.owner_id
                      AND wm.status = 'active'
                    ORDER BY wm.id
                    LIMIT 1
                )
                WHERE workspace_id IS NULL
                """
            )
        )
        bind.execute(
            text(
                """
                UPDATE boards
                SET workspace_id = (
                    SELECT w.id
                    FROM workspaces w
                    WHERE w.owner_id = boards.owner_id
                    ORDER BY w.id
                    LIMIT 1
                )
                WHERE workspace_id IS NULL
                """
            )
        )

    if _table_exists("tasks") and _has_column("tasks", "workspace_id"):
        bind.execute(
            text(
                """
                UPDATE tasks
                SET workspace_id = (
                    SELECT b.workspace_id
                    FROM boards b
                    WHERE b.id = tasks.board_id
                )
                WHERE workspace_id IS NULL
                """
            )
        )

    if _table_exists("plans") and _has_column("plans", "workspace_id"):
        bind.execute(
            text(
                """
                UPDATE plans
                SET workspace_id = (
                    SELECT wm.workspace_id
                    FROM workspace_members wm
                    WHERE wm.user_id = plans.owner_id
                      AND wm.status = 'active'
                    ORDER BY wm.id
                    LIMIT 1
                )
                WHERE workspace_id IS NULL
                """
            )
        )
        bind.execute(
            text(
                """
                UPDATE plans
                SET workspace_id = (
                    SELECT w.id
                    FROM workspaces w
                    WHERE w.owner_id = plans.owner_id
                    ORDER BY w.id
                    LIMIT 1
                )
                WHERE workspace_id IS NULL
                """
            )
        )


def _tighten_nullability_when_possible():
    bind = op.get_bind()

    if _table_exists("boards") and _has_column("boards", "workspace_id"):
        remaining = bind.execute(
            text("SELECT COUNT(*) FROM boards WHERE workspace_id IS NULL")
        ).scalar_one()
        if remaining == 0:
            with op.batch_alter_table("boards") as batch_op:
                batch_op.alter_column("workspace_id", existing_type=sa.Integer(), nullable=False)

    if _table_exists("tasks") and _has_column("tasks", "workspace_id"):
        remaining = bind.execute(
            text("SELECT COUNT(*) FROM tasks WHERE workspace_id IS NULL")
        ).scalar_one()
        if remaining == 0:
            with op.batch_alter_table("tasks") as batch_op:
                batch_op.alter_column("workspace_id", existing_type=sa.Integer(), nullable=False)

    if _table_exists("plans") and _has_column("plans", "workspace_id"):
        remaining = bind.execute(
            text("SELECT COUNT(*) FROM plans WHERE workspace_id IS NULL")
        ).scalar_one()
        if remaining == 0:
            with op.batch_alter_table("plans") as batch_op:
                batch_op.alter_column("workspace_id", existing_type=sa.Integer(), nullable=False)


def _ensure_indexes():
    if _table_exists("boards") and _has_column("boards", "workspace_id"):
        if not _has_index("boards", "ix_boards_workspace_id"):
            op.create_index("ix_boards_workspace_id", "boards", ["workspace_id"])

    if _table_exists("tasks") and _has_column("tasks", "workspace_id"):
        if not _has_index("tasks", "ix_tasks_workspace_status"):
            op.create_index(
                "ix_tasks_workspace_status",
                "tasks",
                ["workspace_id", "status"],
            )
        if not _has_index("tasks", "ix_tasks_workspace_assignee_status"):
            op.create_index(
                "ix_tasks_workspace_assignee_status",
                "tasks",
                ["workspace_id", "assignee_id", "status"],
            )
        if not _has_index("tasks", "ix_tasks_workspace_due_date"):
            op.create_index(
                "ix_tasks_workspace_due_date",
                "tasks",
                ["workspace_id", "due_date"],
            )

    if _table_exists("plans") and _has_column("plans", "workspace_id"):
        if not _has_index("plans", "ix_plans_workspace_id"):
            op.create_index("ix_plans_workspace_id", "plans", ["workspace_id"])


def upgrade() -> None:
    _ensure_workspace_id_columns()
    _backfill_workspace_id()
    _tighten_nullability_when_possible()
    _ensure_indexes()


def downgrade() -> None:
    if _table_exists("plans") and _has_index("plans", "ix_plans_workspace_id"):
        op.drop_index("ix_plans_workspace_id", table_name="plans")
    if _table_exists("tasks") and _has_index("tasks", "ix_tasks_workspace_due_date"):
        op.drop_index("ix_tasks_workspace_due_date", table_name="tasks")
    if _table_exists("tasks") and _has_index("tasks", "ix_tasks_workspace_assignee_status"):
        op.drop_index("ix_tasks_workspace_assignee_status", table_name="tasks")
    if _table_exists("tasks") and _has_index("tasks", "ix_tasks_workspace_status"):
        op.drop_index("ix_tasks_workspace_status", table_name="tasks")
    if _table_exists("boards") and _has_index("boards", "ix_boards_workspace_id"):
        op.drop_index("ix_boards_workspace_id", table_name="boards")

    if _table_exists("plans") and _has_column("plans", "workspace_id"):
        with op.batch_alter_table("plans") as batch_op:
            batch_op.drop_column("workspace_id")

    if _table_exists("tasks") and _has_column("tasks", "workspace_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.drop_column("workspace_id")

    if _table_exists("boards") and _has_column("boards", "workspace_id"):
        with op.batch_alter_table("boards") as batch_op:
            batch_op.drop_column("workspace_id")
