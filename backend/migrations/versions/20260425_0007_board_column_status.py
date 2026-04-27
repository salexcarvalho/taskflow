"""add status to board columns

Revision ID: 20260425_0007
Revises: 20260425_0006
Create Date: 2026-04-25 14:10:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect, text


revision: str = "20260425_0007"
down_revision: Union[str, None] = "20260425_0006"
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
    if not _table_exists("board_columns"):
        return

    if not _has_column("board_columns", "status"):
        with op.batch_alter_table("board_columns") as batch_op:
            batch_op.add_column(sa.Column("status", sa.String(length=20), nullable=True))

    bind = op.get_bind()
    bind.execute(
        text(
            """
            UPDATE board_columns
            SET status = CASE
                WHEN lower(name) LIKE '%backlog%' THEN 'backlog'
                WHEN lower(name) LIKE '%planej%' OR lower(name) LIKE '%planned%' THEN 'planned'
                WHEN lower(name) LIKE '%a fazer%' OR lower(name) LIKE '%todo%' OR lower(name) LIKE '%to do%' OR lower(name) LIKE '%open%' THEN 'open'
                WHEN lower(name) LIKE '%progresso%' OR lower(name) LIKE '%andamento%' OR lower(name) LIKE '%progress%' OR lower(name) LIKE '%wip%' THEN 'in_progress'
                WHEN lower(name) LIKE '%revis%' OR lower(name) LIKE '%review%' THEN 'review'
                WHEN lower(name) LIKE '%bloque%' OR lower(name) LIKE '%block%' THEN 'blocked'
                WHEN lower(name) LIKE '%concl%' OR lower(name) LIKE '%done%' OR lower(name) LIKE '%final%' THEN 'done'
                WHEN lower(name) LIKE '%cancel%' THEN 'canceled'
                ELSE status
            END
            WHERE status IS NULL OR status = ''
            """
        )
    )


def downgrade() -> None:
    if not _table_exists("board_columns") or not _has_column("board_columns", "status"):
        return

    with op.batch_alter_table("board_columns") as batch_op:
        batch_op.drop_column("status")
