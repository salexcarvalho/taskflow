"""add stripe price id to billing catalog

Revision ID: 20260425_0006
Revises: 20260425_0005
Create Date: 2026-04-25 12:20:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260425_0006"
down_revision: Union[str, None] = "20260425_0005"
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
    if not _table_exists("billing_catalog_plans") or _has_column("billing_catalog_plans", "stripe_price_id"):
        return

    with op.batch_alter_table("billing_catalog_plans") as batch_op:
        batch_op.add_column(sa.Column("stripe_price_id", sa.String(length=255), nullable=True))


def downgrade() -> None:
    if not _table_exists("billing_catalog_plans") or not _has_column("billing_catalog_plans", "stripe_price_id"):
        return

    with op.batch_alter_table("billing_catalog_plans") as batch_op:
        batch_op.drop_column("stripe_price_id")