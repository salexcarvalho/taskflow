"""add legal_documents and user_legal_acceptances tables

Revision ID: 20260503_0018
Revises: 20260503_0017
Create Date: 2026-05-03 12:00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20260503_0018"
down_revision: Union[str, None] = "20260503_0017"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    bind = op.get_bind()
    return table_name in inspect(bind).get_table_names()


def upgrade() -> None:
    if not _table_exists("legal_documents"):
        op.create_table(
            "legal_documents",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("document_key", sa.String(length=50), nullable=False),
            sa.Column("title", sa.String(length=255), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("version", sa.String(length=50), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
            sa.Column("published_at", sa.DateTime(), nullable=True),
            sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_legal_documents_id", "legal_documents", ["id"], unique=False)
        op.create_index("ix_legal_documents_key_status", "legal_documents", ["document_key", "status"], unique=False)
        op.create_index("ix_legal_documents_published_at", "legal_documents", ["published_at"], unique=False)

    if not _table_exists("user_legal_acceptances"):
        op.create_table(
            "user_legal_acceptances",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("legal_document_id", sa.Integer(), sa.ForeignKey("legal_documents.id"), nullable=False),
            sa.Column("document_key", sa.String(length=50), nullable=False),
            sa.Column("version", sa.String(length=50), nullable=False),
            sa.Column("accepted_at", sa.DateTime(), server_default=sa.func.now()),
            sa.Column("ip_address", sa.String(length=45), nullable=True),
            sa.Column("user_agent", sa.String(length=512), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "legal_document_id", name="uq_user_legal_acceptance"),
        )
        op.create_index("ix_user_legal_acceptances_id", "user_legal_acceptances", ["id"], unique=False)
        op.create_index("ix_user_legal_acceptances_user_key", "user_legal_acceptances", ["user_id", "document_key"], unique=False)


def downgrade() -> None:
    if _table_exists("user_legal_acceptances"):
        op.drop_index("ix_user_legal_acceptances_user_key", table_name="user_legal_acceptances")
        op.drop_index("ix_user_legal_acceptances_id", table_name="user_legal_acceptances")
        op.drop_table("user_legal_acceptances")

    if _table_exists("legal_documents"):
        op.drop_index("ix_legal_documents_published_at", table_name="legal_documents")
        op.drop_index("ix_legal_documents_key_status", table_name="legal_documents")
        op.drop_index("ix_legal_documents_id", table_name="legal_documents")
        op.drop_table("legal_documents")
