from enum import Enum
from pydantic import BaseModel, EmailStr, Field, field_validator
from datetime import datetime
from typing import Optional, Literal
import re

from app.schemas.auth import _normalize_cpf, _normalize_phone, _normalize_zipcode


class WorkspaceRole(str, Enum):
    admin = "admin"
    manager = "manager"
    member = "member"
    guest = "guest"


class WorkspaceMemberStatus(str, Enum):
    invited = "invited"
    active = "active"
    suspended = "suspended"
    removed = "removed"


def _normalize_cnpj(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 14:
        raise ValueError("CNPJ deve conter 14 dígitos")
    if digits == digits[0] * 14:
        raise ValueError("CNPJ inválido")
    weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    total1 = sum(int(digits[i]) * weights1[i] for i in range(12))
    digit1 = (total1 % 11) % 10
    total2 = sum(int(digits[i]) * weights2[i] for i in range(13))
    digit2 = (total2 % 11) % 10
    if digit1 != int(digits[12]) or digit2 != int(digits[13]):
        raise ValueError("CNPJ inválido")
    return f"{digits[:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:]}"


def _normalize_phone(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) < 10 or len(digits) > 11:
        raise ValueError("Telefone deve ter 10 ou 11 dígitos (com DDD)")
    return f"({digits[:2]}) {digits[2:]}"


def _normalize_zipcode(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 8:
        raise ValueError("CEP deve conter 8 dígitos")
    return f"{digits[:5]}-{digits[5:]}"


class WorkspaceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    slug: Optional[str] = Field(None, pattern=r"^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$")
    cnpj: Optional[str] = None
    legal_name: Optional[str] = None
    billing_email: Optional[EmailStr] = None
    phone_primary: Optional[str] = None
    phone_secondary: Optional[str] = None
    address_zipcode: Optional[str] = None
    address_street: Optional[str] = None
    address_number: Optional[str] = None
    address_complement: Optional[str] = None
    address_district: Optional[str] = None
    address_city: Optional[str] = None
    address_state: Optional[str] = None

    @field_validator("cnpj")
    @classmethod
    def validate_cnpj(cls, v):
        return _normalize_cnpj(v)

    @field_validator("phone_primary")
    @classmethod
    def validate_phone_primary(cls, v):
        return _normalize_phone(v)

    @field_validator("phone_secondary")
    @classmethod
    def validate_phone_secondary(cls, v):
        return _normalize_phone(v)

    @field_validator("address_zipcode")
    @classmethod
    def validate_zipcode(cls, v):
        return _normalize_zipcode(v)

    @field_validator("address_state")
    @classmethod
    def validate_state(cls, v):
        if v and len(v) != 2:
            raise ValueError("Estado deve ter 2 caracteres (sigla)")
        return v.upper() if v else v


class WorkspaceUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    cnpj: Optional[str] = None
    legal_name: Optional[str] = None
    billing_email: Optional[EmailStr] = None
    phone_primary: Optional[str] = None
    phone_secondary: Optional[str] = None
    address_zipcode: Optional[str] = None
    address_street: Optional[str] = None
    address_number: Optional[str] = None
    address_complement: Optional[str] = None
    address_district: Optional[str] = None
    address_city: Optional[str] = None
    address_state: Optional[str] = None
    branding_logo_url: Optional[str] = None
    branding_logo_light_url: Optional[str] = None
    branding_logo_dark_url: Optional[str] = None
    branding_icon_url: Optional[str] = None
    branding_primary_color: Optional[str] = None
    branding_system_name: Optional[str] = None
    branding_system_version: Optional[str] = None
    theme_preference: Optional[str] = None
    focus_timer_preferences: Optional[str] = None

    @field_validator("cnpj")
    @classmethod
    def validate_cnpj(cls, v):
        return _normalize_cnpj(v)

    @field_validator("phone_primary")
    @classmethod
    def validate_phone_primary(cls, v):
        return _normalize_phone(v)

    @field_validator("phone_secondary")
    @classmethod
    def validate_phone_secondary(cls, v):
        return _normalize_phone(v)

    @field_validator("address_zipcode")
    @classmethod
    def validate_zipcode(cls, v):
        return _normalize_zipcode(v)

    @field_validator("address_state")
    @classmethod
    def validate_state(cls, v):
        if v and len(v) != 2:
            raise ValueError("Estado deve ter 2 caracteres (sigla)")
        return v.upper() if v else v


class WorkspaceMemberResponse(BaseModel):
    id: int
    workspace_id: int
    user_id: int
    role: str
    status: str
    invited_by: Optional[int] = None
    joined_at: Optional[datetime] = None
    created_at: datetime

    user_name: Optional[str] = None
    user_email: Optional[str] = None
    avatar_url: Optional[str] = None
    user_is_active: Optional[bool] = None
    two_factor_enabled: Optional[bool] = None
    cpf: Optional[str] = None
    phone_primary: Optional[str] = None
    phone_secondary: Optional[str] = None
    address_zipcode: Optional[str] = None
    address_street: Optional[str] = None
    address_number: Optional[str] = None
    address_complement: Optional[str] = None
    address_district: Optional[str] = None
    address_city: Optional[str] = None
    address_state: Optional[str] = None
    user_created_at: Optional[datetime] = None
    user_updated_at: Optional[datetime] = None


class WorkspaceResponse(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str]
    owner_id: int
    is_active: int
    cnpj: Optional[str] = None
    legal_name: Optional[str] = None
    billing_email: Optional[str] = None
    phone_primary: Optional[str] = None
    phone_secondary: Optional[str] = None
    address_zipcode: Optional[str] = None
    address_street: Optional[str] = None
    address_number: Optional[str] = None
    address_complement: Optional[str] = None
    address_district: Optional[str] = None
    address_city: Optional[str] = None
    address_state: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class InvitationCreate(BaseModel):
    email: EmailStr
    role: WorkspaceRole = WorkspaceRole.member


class InvitationResponse(BaseModel):
    id: int
    workspace_id: int
    email: str
    role: str
    status: str
    invited_by: Optional[int] = None
    expires_at: datetime
    accepted_at: Optional[datetime] = None
    created_at: datetime


class InvitationAcceptRequest(BaseModel):
    token: str


class MemberUpdateRequest(BaseModel):
    role: Optional[WorkspaceRole] = None
    status: Optional[WorkspaceMemberStatus] = None
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    cpf: Optional[str] = None
    phone_primary: Optional[str] = None
    phone_secondary: Optional[str] = None
    address_zipcode: Optional[str] = None
    address_street: Optional[str] = Field(None, max_length=255)
    address_number: Optional[str] = Field(None, max_length=20)
    address_complement: Optional[str] = Field(None, max_length=100)
    address_district: Optional[str] = Field(None, max_length=100)
    address_city: Optional[str] = Field(None, max_length=100)
    address_state: Optional[str] = None

    @field_validator("cpf")
    @classmethod
    def validate_cpf(cls, v):
        return _normalize_cpf(v)

    @field_validator("phone_primary")
    @classmethod
    def validate_phone_primary(cls, v):
        return _normalize_phone(v)

    @field_validator("phone_secondary")
    @classmethod
    def validate_phone_secondary(cls, v):
        return _normalize_phone(v)

    @field_validator("address_zipcode")
    @classmethod
    def validate_zipcode(cls, v):
        return _normalize_zipcode(v)

    @field_validator("address_state")
    @classmethod
    def validate_state(cls, v):
        if v and len(v) != 2:
            raise ValueError("Estado deve ter 2 caracteres (sigla)")
        return v.upper() if v else v


class PreviousOwnerRole(str, Enum):
    admin = "admin"
    manager = "manager"
    member = "member"


class OwnershipTransferRequest(BaseModel):
    target_user_id: int = Field(..., ge=1)
    previous_owner_role: PreviousOwnerRole = PreviousOwnerRole.admin


class WorkspaceSettingsResponse(BaseModel):
    workspace_id: int
    name: str
    branding_logo_url: Optional[str] = None
    branding_logo_light_url: Optional[str] = None
    branding_logo_dark_url: Optional[str] = None
    branding_icon_url: Optional[str] = None
    branding_primary_color: Optional[str] = None
    branding_system_name: Optional[str] = None
    branding_system_version: Optional[str] = None
    theme_preference: Optional[str] = None
    focus_timer_preferences: Optional[str] = None
    security_preferences: Optional[str] = None


class WorkspaceSettingsUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    branding_logo_url: Optional[str] = None
    branding_logo_light_url: Optional[str] = None
    branding_logo_dark_url: Optional[str] = None
    branding_icon_url: Optional[str] = None
    branding_primary_color: Optional[str] = None
    branding_system_name: Optional[str] = None
    branding_system_version: Optional[str] = None
    theme_preference: Optional[str] = None
    focus_timer_preferences: Optional[str] = None
    security_preferences: Optional[str] = None


class PublicBrandingResponse(BaseModel):
    system_name: Optional[str] = None
    fallback_name: str = "Sistema"
    logo_url: Optional[str] = None
    logo_light_url: Optional[str] = None
    logo_dark_url: Optional[str] = None
    favicon_url: Optional[str] = None
    primary_color: Optional[str] = None
    system_version: Optional[str] = None


class WorkspaceFavoriteCreate(BaseModel):
    item_type: Literal["task", "board", "plan"]
    item_id: int = Field(..., ge=1)
    label: str = Field(..., min_length=1, max_length=255)
    path: Optional[str] = Field(default=None, max_length=255)


class WorkspaceFavoriteResponse(BaseModel):
    favorite_id: int
    workspace_id: int
    user_id: int
    item_type: str
    item_id: int
    label: str
    path: Optional[str] = None
    created_at: datetime
