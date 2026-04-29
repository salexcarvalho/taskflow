"""add workspace rbac matrix

Revision ID: 20260425_0010
Revises: 20260425_0009
Create Date: 2026-04-25 18:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260425_0010"
down_revision: Union[str, None] = "20260425_0009"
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
    return column_name in {column["name"] for column in inspector.get_columns(table_name)}


def upgrade() -> None:
    if not _table_exists("workspaces") or _has_column("workspaces", "rbac_matrix"):
        return

    with op.batch_alter_table("workspaces") as batch_op:
        batch_op.add_column(sa.Column("rbac_matrix", sa.Text(), nullable=True))


def downgrade() -> None:
    if not _table_exists("workspaces") or not _has_column("workspaces", "rbac_matrix"):
        return

    with op.batch_alter_table("workspaces") as batch_op:
        batch_op.drop_column("rbac_matrix")
