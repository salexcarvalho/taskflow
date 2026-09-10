"""workspace branding system name

Revision ID: 20260429_0014
Revises: 20260427_0013
Create Date: 2026-04-29 17:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260429_0014"
down_revision: Union[str, None] = "20260427_0013"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = [c["name"] for c in inspector.get_columns("workspaces")]
    if "branding_system_name" not in columns:
        op.add_column(
            "workspaces",
            sa.Column("branding_system_name", sa.String(255), nullable=True),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = [c["name"] for c in inspector.get_columns("workspaces")]
    if "branding_system_name" in columns:
        op.drop_column("workspaces", "branding_system_name")
