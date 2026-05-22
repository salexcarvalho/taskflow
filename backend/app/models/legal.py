from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base

DOCUMENT_KEY_TERMS = "terms_of_use"
DOCUMENT_KEY_PRIVACY = "privacy_policy"
VALID_DOCUMENT_KEYS = {DOCUMENT_KEY_TERMS, DOCUMENT_KEY_PRIVACY}

STATUS_DRAFT = "draft"
STATUS_PUBLISHED = "published"
STATUS_ARCHIVED = "archived"
VALID_STATUSES = {STATUS_DRAFT, STATUS_PUBLISHED, STATUS_ARCHIVED}


class LegalDocument(Base):
    __tablename__ = "legal_documents"
    __table_args__ = (
        Index("ix_legal_documents_key_status", "document_key", "status"),
        Index("ix_legal_documents_published_at", "published_at"),
    )

    id = Column(Integer, primary_key=True, index=True)
    document_key = Column(String(50), nullable=False)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    version = Column(String(50), nullable=False)
    status = Column(String(20), nullable=False, default=STATUS_DRAFT)
    published_at = Column(DateTime, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    creator = relationship("User", foreign_keys=[created_by])
    updater = relationship("User", foreign_keys=[updated_by])
    acceptances = relationship(
        "UserLegalAcceptance", back_populates="legal_document", cascade="all, delete-orphan"
    )


class UserLegalAcceptance(Base):
    __tablename__ = "user_legal_acceptances"
    __table_args__ = (
        UniqueConstraint("user_id", "legal_document_id", name="uq_user_legal_acceptance"),
        Index("ix_user_legal_acceptances_user_key", "user_id", "document_key"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    legal_document_id = Column(Integer, ForeignKey("legal_documents.id"), nullable=False)
    document_key = Column(String(50), nullable=False)
    version = Column(String(50), nullable=False)
    accepted_at = Column(DateTime, server_default=func.now())
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(512), nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", foreign_keys=[user_id])
    legal_document = relationship("LegalDocument", back_populates="acceptances")
