"""workspace branding system version

Revision ID: 20260429_0015
Revises: 20260429_0014
Create Date: 2026-04-29 17:35:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260429_0015"
down_revision: Union[str, None] = "20260429_0014"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = [c["name"] for c in inspector.get_columns("workspaces")]
    if "branding_system_version" not in columns:
        op.add_column(
            "workspaces",
            sa.Column("branding_system_version", sa.String(80), nullable=True),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = [c["name"] for c in inspector.get_columns("workspaces")]
    if "branding_system_version" in columns:
        op.drop_column("workspaces", "branding_system_version")
