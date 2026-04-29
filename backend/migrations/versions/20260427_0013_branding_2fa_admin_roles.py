"""branding 2fa and admin workspace roles

Revision ID: 20260427_0013
Revises: 20260427_0012
Create Date: 2026-04-27 18:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260427_0013"
down_revision: Union[str, None] = "20260427_0012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_column(table_name: str, column_name: str) -> bool:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return False
    return column_name in {column["name"] for column in inspector.get_columns(table_name)}


def _table_exists(table_name: str) -> bool:
    return table_name in inspect(op.get_bind()).get_table_names()


def upgrade() -> None:
    if _table_exists("workspaces"):
        with op.batch_alter_table("workspaces") as batch_op:
            if not _has_column("workspaces", "branding_logo_light_url"):
                batch_op.add_column(sa.Column("branding_logo_light_url", sa.Text(), nullable=True))
            if not _has_column("workspaces", "branding_logo_dark_url"):
                batch_op.add_column(sa.Column("branding_logo_dark_url", sa.Text(), nullable=True))
            if not _has_column("workspaces", "branding_icon_url"):
                batch_op.add_column(sa.Column("branding_icon_url", sa.Text(), nullable=True))

        op.execute(
            "UPDATE workspaces SET branding_logo_light_url = branding_logo_url "
            "WHERE branding_logo_light_url IS NULL AND branding_logo_url IS NOT NULL"
        )

    if _table_exists("users"):
        with op.batch_alter_table("users") as batch_op:
            if not _has_column("users", "two_factor_secret"):
                batch_op.add_column(sa.Column("two_factor_secret", sa.Text(), nullable=True))
            if not _has_column("users", "two_factor_enabled"):
                batch_op.add_column(sa.Column("two_factor_enabled", sa.Boolean(), nullable=True, server_default=sa.false()))

    if _table_exists("workspace_members"):
        op.execute("UPDATE workspace_members SET role = 'admin' WHERE role = 'owner'")


def downgrade() -> None:
    if _table_exists("users"):
        with op.batch_alter_table("users") as batch_op:
            if _has_column("users", "two_factor_enabled"):
                batch_op.drop_column("two_factor_enabled")
            if _has_column("users", "two_factor_secret"):
                batch_op.drop_column("two_factor_secret")

    if _table_exists("workspaces"):
        with op.batch_alter_table("workspaces") as batch_op:
            if _has_column("workspaces", "branding_icon_url"):
                batch_op.drop_column("branding_icon_url")
            if _has_column("workspaces", "branding_logo_dark_url"):
                batch_op.drop_column("branding_logo_dark_url")
            if _has_column("workspaces", "branding_logo_light_url"):
                batch_op.drop_column("branding_logo_light_url")
