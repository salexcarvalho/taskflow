"""add workspace settings and favorites

Revision ID: 20260420_0002
Revises: 20260420_0001
Create Date: 2026-04-20 00:40:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260420_0002"
down_revision: Union[str, None] = "20260420_0001"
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
    if _table_exists("workspaces"):
        with op.batch_alter_table("workspaces") as batch_op:
            if not _has_column("workspaces", "branding_logo_url"):
                batch_op.add_column(sa.Column("branding_logo_url", sa.Text(), nullable=True))
            if not _has_column("workspaces", "branding_primary_color"):
                batch_op.add_column(sa.Column("branding_primary_color", sa.String(length=20), nullable=True))
            if not _has_column("workspaces", "theme_preference"):
                batch_op.add_column(sa.Column("theme_preference", sa.String(length=20), nullable=True))
            if not _has_column("workspaces", "focus_timer_preferences"):
                batch_op.add_column(sa.Column("focus_timer_preferences", sa.Text(), nullable=True))

    if not _table_exists("workspace_favorites"):
        op.create_table(
            "workspace_favorites",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("workspace_id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("item_type", sa.String(length=30), nullable=False),
            sa.Column("item_id", sa.Integer(), nullable=False),
            sa.Column("label", sa.String(length=255), nullable=False),
            sa.Column("path", sa.String(length=255), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.UniqueConstraint(
                "workspace_id",
                "user_id",
                "item_type",
                "item_id",
                name="uq_workspace_favorite_item",
            ),
        )
        op.create_index("ix_workspace_favorites_id", "workspace_favorites", ["id"], unique=False)


def downgrade() -> None:
    if _table_exists("workspace_favorites"):
        op.drop_index("ix_workspace_favorites_id", table_name="workspace_favorites")
        op.drop_table("workspace_favorites")

    if _table_exists("workspaces"):
        with op.batch_alter_table("workspaces") as batch_op:
            if _has_column("workspaces", "focus_timer_preferences"):
                batch_op.drop_column("focus_timer_preferences")
            if _has_column("workspaces", "theme_preference"):
                batch_op.drop_column("theme_preference")
            if _has_column("workspaces", "branding_primary_color"):
                batch_op.drop_column("branding_primary_color")
            if _has_column("workspaces", "branding_logo_url"):
                batch_op.drop_column("branding_logo_url")
