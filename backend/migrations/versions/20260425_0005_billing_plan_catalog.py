"""add billing plan catalog

Revision ID: 20260425_0005
Revises: 20260420_0004
Create Date: 2026-04-25 11:30:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260425_0005"
down_revision: Union[str, None] = "20260420_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def upgrade() -> None:
    if _table_exists("billing_catalog_plans"):
        return

    op.create_table(
        "billing_catalog_plans",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("monthly_price_brl", sa.Float(), nullable=True),
        sa.Column("annual_price_brl", sa.Float(), nullable=True),
        sa.Column("max_workspaces", sa.Integer(), nullable=True),
        sa.Column("max_members", sa.Integer(), nullable=True),
        sa.Column("storage_gb", sa.Integer(), nullable=True),
        sa.Column("badge", sa.String(length=80), nullable=True),
        sa.Column("button_label", sa.String(length=80), nullable=True),
        sa.Column("highlight", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("contact_sales", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("is_active", sa.Integer(), nullable=True, server_default="1"),
        sa.Column("sort_order", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("features", sa.JSON(), nullable=False),
        sa.Column("absent_features", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        sa.UniqueConstraint("code", name="uq_billing_catalog_plans_code"),
    )
    op.create_index(
        "ix_billing_catalog_plans_code",
        "billing_catalog_plans",
        ["code"],
        unique=True,
    )


def downgrade() -> None:
    if not _table_exists("billing_catalog_plans"):
        return

    op.drop_index("ix_billing_catalog_plans_code", table_name="billing_catalog_plans")
    op.drop_table("billing_catalog_plans")