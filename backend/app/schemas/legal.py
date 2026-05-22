from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.models.legal import VALID_DOCUMENT_KEYS, VALID_STATUSES


class LegalDocumentCreate(BaseModel):
    document_key: str = Field(..., description="'terms_of_use' ou 'privacy_policy'")
    title: str = Field(..., min_length=3, max_length=255)
    content: str = Field(..., min_length=10)
    version: str = Field(..., min_length=1, max_length=50)

    @field_validator("document_key")
    @classmethod
    def validate_document_key(cls, v: str) -> str:
        if v not in VALID_DOCUMENT_KEYS:
            raise ValueError(f"document_key deve ser um de: {sorted(VALID_DOCUMENT_KEYS)}")
        return v


class LegalDocumentUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=255)
    content: Optional[str] = Field(None, min_length=10)
    version: Optional[str] = Field(None, min_length=1, max_length=50)


class LegalDocumentResponse(BaseModel):
    id: int
    document_key: str
    title: str
    content: str
    version: str
    status: str
    published_at: Optional[datetime] = None
    created_by: Optional[int] = None
    updated_by: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class LegalDocumentSummary(BaseModel):
    """Versão sem conteúdo completo para listagens."""
    id: int
    document_key: str
    title: str
    version: str
    status: str
    published_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class LegalDocumentListResponse(BaseModel):
    items: list[LegalDocumentSummary]
    total: int


class LegalAcceptanceCreate(BaseModel):
    legal_document_id: int
    ip_address: Optional[str] = Field(None, max_length=45)
    user_agent: Optional[str] = Field(None, max_length=512)


class LegalAcceptanceResponse(BaseModel):
    id: int
    user_id: int
    legal_document_id: int
    document_key: str
    version: str
    accepted_at: datetime
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PendingAcceptanceItem(BaseModel):
    document_key: str
    document_id: int
    title: str
    version: str
    content: str


class AcceptanceStatusResponse(BaseModel):
    requires_acceptance: bool
    pending: list[PendingAcceptanceItem]
