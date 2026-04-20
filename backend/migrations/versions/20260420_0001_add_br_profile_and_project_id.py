"""add br profile fields and project_id

Revision ID: 20260420_0001
Revises: 20260419_0003
Create Date: 2026-04-20 00:00:01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect, text


revision: str = "20260420_0001"
down_revision: Union[str, None] = "20260419_0003"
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


def upgrade() -> None:
    if _table_exists("users") and not _has_column("users", "cpf"):
        with op.batch_alter_table("users") as batch_op:
            batch_op.add_column(sa.Column("cpf", sa.String(14), nullable=True))
            batch_op.add_column(
                sa.Column("phone_primary", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("phone_secondary", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_zipcode", sa.String(10), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_street", sa.String(255), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_number", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_complement", sa.String(100), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_district", sa.String(100), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_city", sa.String(100), nullable=True)
            )
            batch_op.add_column(sa.Column("address_state", sa.String(2), nullable=True))

    if _table_exists("workspaces") and not _has_column("workspaces", "cnpj"):
        with op.batch_alter_table("workspaces") as batch_op:
            batch_op.add_column(sa.Column("cnpj", sa.String(18), nullable=True))
            batch_op.add_column(sa.Column("legal_name", sa.String(255), nullable=True))
            batch_op.add_column(
                sa.Column("billing_email", sa.String(255), nullable=True)
            )
            batch_op.add_column(
                sa.Column("phone_primary", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("phone_secondary", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_zipcode", sa.String(10), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_street", sa.String(255), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_number", sa.String(20), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_complement", sa.String(100), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_district", sa.String(100), nullable=True)
            )
            batch_op.add_column(
                sa.Column("address_city", sa.String(100), nullable=True)
            )
            batch_op.add_column(sa.Column("address_state", sa.String(2), nullable=True))

    if _table_exists("tasks") and not _has_column("tasks", "project_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.add_column(sa.Column("project_id", sa.Integer(), nullable=True))
            batch_op.create_foreign_key(
                "fk_tasks_project_id_plans",
                "plans",
                ["project_id"],
                ["id"],
                ondelete="SET NULL",
            )

    if _table_exists("plans") and not _has_column("plans", "is_default"):
        with op.batch_alter_table("plans") as batch_op:
            batch_op.add_column(sa.Column("is_default", sa.Integer(), default=0))

    _backfill_default_projects()
    _backfill_tasks_project_id()
    _make_project_id_required()


def _backfill_default_projects():
    if not _has_column("plans", "is_default"):
        return
    bind = op.get_bind()
    if _table_exists("workspaces") and _table_exists("plans"):
        workspaces = bind.execute(text("SELECT id FROM workspaces")).fetchall()
        for ws in workspaces:
            existing = bind.execute(
                text(
                    "SELECT id FROM plans WHERE workspace_id = :ws_id AND is_default = 1"
                ),
                {"ws_id": ws.id},
            ).first()
            if not existing:
                plan = bind.execute(
                    text("""
                        INSERT INTO plans (title, description, workspace_id, owner_id, status, is_default)
                        SELECT 'Backlog', 'Projeto padrão', id, owner_id, 'active', 1
                        FROM workspaces WHERE id = :ws_id
                    """),
                    {"ws_id": ws.id},
                )


def _backfill_tasks_project_id():
    if not _has_column("tasks", "project_id") or not _has_column(
        "tasks", "workspace_id"
    ):
        return
    bind = op.get_bind()
    if _table_exists("plans"):
        bind.execute(
            text("""
                UPDATE tasks
                SET project_id = (
                    SELECT id FROM plans
                    WHERE workspace_id = tasks.workspace_id AND is_default = 1
                    LIMIT 1
                )
                WHERE project_id IS NULL AND workspace_id IS NOT NULL
            """)
        )


def _make_project_id_required():
    bind = op.get_bind()
    if _has_column("tasks", "project_id"):
        remaining = bind.execute(
            text("SELECT COUNT(*) FROM tasks WHERE project_id IS NULL")
        ).scalar_one()
        if remaining == 0:
            with op.batch_alter_table("tasks") as batch_op:
                batch_op.alter_column(
                    "project_id", existing_type=sa.Integer(), nullable=False
                )


def downgrade() -> None:
    if _table_exists("tasks") and _has_column("tasks", "project_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.drop_constraint("fk_tasks_project_id_plans", type_="foreignkey")
            batch_op.drop_column("project_id")

    if _table_exists("workspaces") and _has_column("workspaces", "address_state"):
        with op.batch_alter_table("workspaces") as batch_op:
            batch_op.drop_column("address_state")
            batch_op.drop_column("address_city")
            batch_op.drop_column("address_district")
            batch_op.drop_column("address_complement")
            batch_op.drop_column("address_number")
            batch_op.drop_column("address_street")
            batch_op.drop_column("address_zipcode")
            batch_op.drop_column("phone_secondary")
            batch_op.drop_column("phone_primary")
            batch_op.drop_column("billing_email")
            batch_op.drop_column("legal_name")
            batch_op.drop_column("cnpj")

    if _table_exists("users") and _has_column("users", "address_state"):
        with op.batch_alter_table("users") as batch_op:
            batch_op.drop_column("address_state")
            batch_op.drop_column("address_city")
            batch_op.drop_column("address_district")
            batch_op.drop_column("address_complement")
            batch_op.drop_column("address_number")
            batch_op.drop_column("address_street")
            batch_op.drop_column("address_zipcode")
            batch_op.drop_column("phone_secondary")
            batch_op.drop_column("phone_primary")
            batch_op.drop_column("cpf")

    if _table_exists("plans") and _has_column("plans", "is_default"):
        with op.batch_alter_table("plans") as batch_op:
            batch_op.drop_column("is_default")
