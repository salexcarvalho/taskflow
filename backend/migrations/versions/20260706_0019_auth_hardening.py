"""add login lockout fields, hash refresh tokens, add password_reset_tokens

Revision ID: 20260706_0019
Revises: 20260503_0018
Create Date: 2026-07-06 12:00:00
"""

import hashlib
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260706_0019"
down_revision: Union[str, None] = "20260503_0018"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def _column_exists(table_name: str, column_name: str) -> bool:
    bind = op.get_bind()
    columns = [col["name"] for col in inspect(bind).get_columns(table_name)]
    return column_name in columns


def upgrade() -> None:
    if not _column_exists("users", "failed_login_attempts"):
        op.add_column(
            "users",
            sa.Column("failed_login_attempts", sa.Integer(), nullable=False, server_default="0"),
        )
    if not _column_exists("users", "locked_until"):
        op.add_column("users", sa.Column("locked_until", sa.DateTime(), nullable=True))

    if _column_exists("refresh_tokens", "token") and not _column_exists("refresh_tokens", "token_hash"):
        op.add_column("refresh_tokens", sa.Column("token_hash", sa.String(length=64), nullable=True))

        bind = op.get_bind()
        rows = bind.execute(sa.text("SELECT id, token FROM refresh_tokens")).fetchall()
        for row in rows:
            token_hash = hashlib.sha256(row.token.encode()).hexdigest()
            bind.execute(
                sa.text("UPDATE refresh_tokens SET token_hash = :token_hash WHERE id = :id"),
                {"token_hash": token_hash, "id": row.id},
            )

        with op.batch_alter_table("refresh_tokens") as batch_op:
            batch_op.alter_column("token_hash", nullable=False)
            batch_op.drop_column("token")
            batch_op.create_unique_constraint("uq_refresh_tokens_token_hash", ["token_hash"])
        op.create_index(
            "ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"], unique=False
        )

    if not _table_exists("password_reset_tokens"):
        op.create_table(
            "password_reset_tokens",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("used_at", sa.DateTime(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("token_hash", name="uq_password_reset_tokens_token_hash"),
        )
        op.create_index(
            "ix_password_reset_tokens_token_hash", "password_reset_tokens", ["token_hash"], unique=False
        )


def downgrade() -> None:
    if _table_exists("password_reset_tokens"):
        op.drop_index("ix_password_reset_tokens_token_hash", table_name="password_reset_tokens")
        op.drop_table("password_reset_tokens")

    if _column_exists("refresh_tokens", "token_hash") and not _column_exists("refresh_tokens", "token"):
        op.drop_index("ix_refresh_tokens_token_hash", table_name="refresh_tokens")
        with op.batch_alter_table("refresh_tokens") as batch_op:
            batch_op.drop_constraint("uq_refresh_tokens_token_hash", type_="unique")
            batch_op.add_column(sa.Column("token", sa.Text(), nullable=True))
            batch_op.alter_column("token", nullable=False)

    if _column_exists("users", "locked_until"):
        op.drop_column("users", "locked_until")
    if _column_exists("users", "failed_login_attempts"):
        op.drop_column("users", "failed_login_attempts")
