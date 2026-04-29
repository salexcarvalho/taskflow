"""allow task without project

Revision ID: 20260427_0012
Revises: 20260425_0011
Create Date: 2026-04-27 12:55:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260427_0012"
down_revision: Union[str, None] = "20260425_0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_column(table_name: str, column_name: str) -> bool:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return False
    return column_name in {column["name"] for column in inspector.get_columns(table_name)}


def upgrade() -> None:
    if _has_column("tasks", "project_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.alter_column(
                "project_id",
                existing_type=sa.Integer(),
                nullable=True,
            )


def downgrade() -> None:
    if _has_column("tasks", "project_id"):
        with op.batch_alter_table("tasks") as batch_op:
            batch_op.alter_column(
                "project_id",
                existing_type=sa.Integer(),
                nullable=False,
            )
