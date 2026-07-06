"""make audit_logs.actor_user_id nullable to support system-originated events

Revision ID: 20260706_0021
Revises: 20260706_0020
Create Date: 2026-07-06 14:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260706_0021"
down_revision: Union[str, None] = "20260706_0020"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("audit_logs") as batch_op:
        batch_op.alter_column("actor_user_id", existing_type=sa.Integer(), nullable=True)


def downgrade() -> None:
    with op.batch_alter_table("audit_logs") as batch_op:
        batch_op.alter_column("actor_user_id", existing_type=sa.Integer(), nullable=False)
