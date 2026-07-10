from enum import Enum
from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
import re
from urllib.parse import urlparse


class UserRole(str, Enum):
    super_admin = "super_admin"
    admin = "admin"
    manager = "manager"
    member = "member"
    guest = "guest"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    otp_code: Optional[str] = None


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    avatar_url: Optional[str] = None
    role: str
    is_active: bool
    two_factor_enabled: bool = False
    bootstrap: Optional["BootstrapContext"] = None

    class Config:
        from_attributes = True


class BootstrapContext(BaseModel):
    active_workspace_id: Optional[int] = None
    default_workspace_id: Optional[int] = None
    has_active_workspace: bool = False
    is_seeded_admin: bool = False
    should_complete_onboarding: bool = False


class UserProfileResponse(BaseModel):
    id: int
    name: str
    email: str
    avatar_url: Optional[str] = None
    role: str
    is_active: bool
    two_factor_enabled: bool = False
    bootstrap: Optional[BootstrapContext] = None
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

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: int
    user: Optional[UserResponse] = None
    requires_2fa: bool = False
    two_factor_token: Optional[str] = None


def _normalize_cpf(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 11:
        raise ValueError("CPF deve conter 11 dígitos")
    if digits == digits[0] * 11:
        raise ValueError("CPF inválido")
    total = sum(int(digits[i]) * (10 - i) for i in range(9))
    digit1 = (total * 10 % 11) % 10
    if digit1 != int(digits[9]):
        raise ValueError("CPF inválido")
    total = sum(int(digits[i]) * (11 - i) for i in range(10))
    digit2 = (total * 10 % 11) % 10
    if digit2 != int(digits[10]):
        raise ValueError("CPF inválido")
    return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"


def _normalize_phone(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) < 10 or len(digits) > 11:
        raise ValueError("Telefone deve ter 10 ou 11 dígitos (com DDD)")
    return f"({digits[:2]}) {digits[2:]}"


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


def _normalize_zipcode(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 8:
        raise ValueError("CEP deve conter 8 dígitos")
    return f"{digits[:5]}-{digits[5:]}"


def _normalize_avatar_url(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    normalized = str(value).strip()
    if not normalized:
        return None
    parsed = urlparse(normalized)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Avatar deve ser uma URL http(s) válida")
    return normalized


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=8)
    role: UserRole = UserRole.member


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(..., min_length=8)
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
    workspace_name: Optional[str] = Field(None, min_length=2, max_length=255)
    workspace_description: Optional[str] = None
    cnpj: Optional[str] = None
    legal_name: Optional[str] = None
    billing_email: Optional[EmailStr] = None
    workspace_phone_primary: Optional[str] = None
    workspace_phone_secondary: Optional[str] = None
    workspace_address_zipcode: Optional[str] = None
    workspace_address_street: Optional[str] = None
    workspace_address_number: Optional[str] = None
    workspace_address_complement: Optional[str] = None
    workspace_address_district: Optional[str] = None
    workspace_address_city: Optional[str] = None
    workspace_address_state: Optional[str] = None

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

    @field_validator("cnpj")
    @classmethod
    def validate_cnpj(cls, v):
        return _normalize_cnpj(v)

    @field_validator("workspace_phone_primary")
    @classmethod
    def validate_workspace_phone_primary(cls, v):
        return _normalize_phone(v)

    @field_validator("workspace_phone_secondary")
    @classmethod
    def validate_workspace_phone_secondary(cls, v):
        return _normalize_phone(v)

    @field_validator("workspace_address_zipcode")
    @classmethod
    def validate_workspace_zipcode(cls, v):
        return _normalize_zipcode(v)

    @field_validator("workspace_address_state")
    @classmethod
    def validate_workspace_state(cls, v):
        if v and len(v) != 2:
            raise ValueError("Estado deve ter 2 caracteres (sigla)")
        return v.upper() if v else v


class UserProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    avatar_url: Optional[str] = None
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

    @field_validator("avatar_url")
    @classmethod
    def validate_avatar_url(cls, v):
        return _normalize_avatar_url(v)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=8)
    new_password: str = Field(..., min_length=8)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


class TwoFactorSetupResponse(BaseModel):
    secret: str
    otpauth_url: str


class TwoFactorConfirmRequest(BaseModel):
    otp_code: str = Field(..., min_length=6, max_length=8)


class TwoFactorDisableRequest(BaseModel):
    password: str = Field(..., min_length=8)
    otp_code: Optional[str] = Field(None, min_length=6, max_length=8)


UserResponse.model_rebuild()
