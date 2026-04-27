"""ensure ai provider config table and secret field

Revision ID: 20260425_0008
Revises: 20260425_0007
Create Date: 2026-04-25 16:20:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260425_0008"
down_revision: Union[str, None] = "20260425_0007"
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
    if not _table_exists("ai_providers"):
        op.create_table(
            "ai_providers",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False, unique=True),
            sa.Column("base_url", sa.String(length=255), nullable=False),
            sa.Column("enabled", sa.Integer(), nullable=True, server_default="1"),
            sa.Column("default_model", sa.String(length=100), nullable=True),
            sa.Column("api_key", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        )
        return

    if not _has_column("ai_providers", "api_key"):
        with op.batch_alter_table("ai_providers") as batch_op:
            batch_op.add_column(sa.Column("api_key", sa.Text(), nullable=True))


def downgrade() -> None:
    if not _table_exists("ai_providers"):
        return

    if _has_column("ai_providers", "api_key"):
        with op.batch_alter_table("ai_providers") as batch_op:
            batch_op.drop_column("api_key")
