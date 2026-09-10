"""add test_modules, task_test_metadata and test_import_runs tables

Revision ID: 20260909_0022
Revises: 20260706_0021
Create Date: 2026-09-09 10:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260909_0022"
down_revision: Union[str, None] = "20260706_0021"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def upgrade() -> None:
    if not _table_exists("test_modules"):
        op.create_table(
            "test_modules",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column(
                "workspace_id",
                sa.Integer(),
                sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("key", sa.String(length=40), nullable=False),
            sa.Column("app", sa.String(length=60), nullable=True),
            sa.Column("section", sa.String(length=120), nullable=True),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("route", sa.String(length=255), nullable=True),
            sa.Column("profiles", sa.String(length=255), nullable=True),
            sa.Column("priority", sa.String(length=10), nullable=True),
            sa.Column("e2e_coverage", sa.String(length=20), nullable=True),
            sa.Column("spec_ref", sa.String(length=255), nullable=True),
            sa.Column("source_file", sa.String(length=512), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("workspace_id", "key", name="uq_test_modules_workspace_key"),
        )
        op.create_index("ix_test_modules_id", "test_modules", ["id"], unique=False)
        op.create_index(
            "ix_test_modules_workspace_app", "test_modules", ["workspace_id", "app"], unique=False
        )

    if not _table_exists("task_test_metadata"):
        op.create_table(
            "task_test_metadata",
            sa.Column(
                "task_id",
                sa.Integer(),
                sa.ForeignKey("tasks.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "workspace_id",
                sa.Integer(),
                sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "test_module_id",
                sa.Integer(),
                sa.ForeignKey("test_modules.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("scenario_key", sa.String(length=60), nullable=False),
            sa.Column("category", sa.String(length=80), nullable=True),
            sa.Column("result", sa.String(length=20), nullable=False, server_default="not_started"),
            sa.Column("result_updated_at", sa.DateTime(), nullable=True),
            sa.Column(
                "result_updated_by",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("gherkin", sa.Text(), nullable=True),
            sa.Column("test_data", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint("task_id"),
            sa.UniqueConstraint(
                "workspace_id", "scenario_key", name="uq_task_test_metadata_workspace_key"
            ),
        )
        op.create_index(
            "ix_task_test_metadata_module_result",
            "task_test_metadata",
            ["test_module_id", "result"],
            unique=False,
        )
        op.create_index(
            "ix_task_test_metadata_workspace_result",
            "task_test_metadata",
            ["workspace_id", "result"],
            unique=False,
        )

    if not _table_exists("test_import_runs"):
        op.create_table(
            "test_import_runs",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column(
                "workspace_id",
                sa.Integer(),
                sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("executed_at", sa.DateTime(), server_default=sa.func.now()),
            sa.Column(
                "executed_by",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("source_dir", sa.String(length=512), nullable=True),
            sa.Column("processed_files", sa.JSON(), nullable=True),
            sa.Column("modules_touched", sa.Integer(), server_default="0"),
            sa.Column("tasks_created", sa.Integer(), server_default="0"),
            sa.Column("tasks_updated", sa.Integer(), server_default="0"),
            sa.Column("tasks_skipped", sa.Integer(), server_default="0"),
            sa.Column("errors", sa.JSON(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_test_import_runs_id", "test_import_runs", ["id"], unique=False)
        op.create_index(
            "ix_test_import_runs_workspace_executed",
            "test_import_runs",
            ["workspace_id", "executed_at"],
            unique=False,
        )


def downgrade() -> None:
    if _table_exists("test_import_runs"):
        op.drop_index("ix_test_import_runs_workspace_executed", table_name="test_import_runs")
        op.drop_index("ix_test_import_runs_id", table_name="test_import_runs")
        op.drop_table("test_import_runs")

    if _table_exists("task_test_metadata"):
        op.drop_index("ix_task_test_metadata_workspace_result", table_name="task_test_metadata")
        op.drop_index("ix_task_test_metadata_module_result", table_name="task_test_metadata")
        op.drop_table("task_test_metadata")

    if _table_exists("test_modules"):
        op.drop_index("ix_test_modules_workspace_app", table_name="test_modules")
        op.drop_index("ix_test_modules_id", table_name="test_modules")
        op.drop_table("test_modules")
