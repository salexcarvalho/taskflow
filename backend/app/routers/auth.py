import secrets

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from datetime import UTC, datetime, timedelta

from app.config import settings
from app.database import get_db
from app.schemas.auth import (
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    TokenResponse,
    UserResponse,
    UserProfileResponse,
    UserCreate,
    UserRegisterRequest,
    UserProfileUpdateRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    TwoFactorSetupResponse,
    TwoFactorConfirmRequest,
    TwoFactorDisableRequest,
)
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.services.auth_service import (
    AccountLockedError,
    authenticate,
    authenticate_user,
    consume_password_reset_token,
    create_password_reset_token,
    refresh_access_token,
    revoke_all_refresh_tokens,
    revoke_token,
    get_password_hash,
    verify_password,
    create_access_token,
    create_refresh_token,
    generate_totp_secret,
    build_totp_uri,
    verify_totp_code,
)
from app.services.notification_service import _send_email as send_password_reset_email
from app.services.audit_service import log_audit_event
from app.services.authorization_service import get_current_user_dep
from app.services.bootstrap_service import build_bootstrap_context
from app.services.object_storage import build_avatar_storage_filename, delete_avatar, store_avatar

router = APIRouter(prefix="/auth", tags=["auth"])

ALLOWED_AVATAR_CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
}
AVATAR_EXTENSION_BY_CONTENT_TYPE = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
}
MAX_AVATAR_BYTES = 10 * 1024 * 1024


def _build_user_response(user: User, db: Session) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        avatar_url=user.avatar_url,
        role=user.role,
        is_active=user.is_active,
        two_factor_enabled=bool(user.two_factor_enabled),
        bootstrap=build_bootstrap_context(db, user),
    )


def _build_user_profile_response(user: User, db: Session) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        avatar_url=user.avatar_url,
        role=user.role,
        is_active=user.is_active,
        two_factor_enabled=bool(user.two_factor_enabled),
        cpf=user.cpf,
        phone_primary=user.phone_primary,
        phone_secondary=user.phone_secondary,
        address_zipcode=user.address_zipcode,
        address_street=user.address_street,
        address_number=user.address_number,
        address_complement=user.address_complement,
        address_district=user.address_district,
        address_city=user.address_city,
        address_state=user.address_state,
        bootstrap=build_bootstrap_context(db, user),
    )


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _log_security_event(db: Session, user: User, action: str, metadata: dict | None = None) -> None:
    membership = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .order_by(WorkspaceMember.id.asc())
        .first()
    )
    if not membership:
        return
    log_audit_event(
        db,
        workspace_id=membership.workspace_id,
        actor_user_id=user.id,
        action=action,
        resource_type="user",
        resource_id=user.id,
        metadata=metadata or {},
    )
    db.commit()


def _get_avatar_extension(content_type: str | None) -> str:
    normalized_content_type = (content_type or "").strip().lower()
    if normalized_content_type not in ALLOWED_AVATAR_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de avatar inválido. Use PNG, JPG, WEBP ou GIF.",
        )

    return AVATAR_EXTENSION_BY_CONTENT_TYPE[normalized_content_type]


def _validate_avatar_payload(payload: bytes) -> None:

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Arquivo de avatar vazio.",
        )

    if len(payload) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Avatar excede o limite de 10 MB.",
        )


def _user_requires_2fa(db: Session, user: User) -> bool:
    from app.lib.security_preferences import parse_security_preferences

    if user.role == "super_admin":
        return bool(user.two_factor_enabled)

    memberships = (
        db.query(WorkspaceMember)
        .join(Workspace, Workspace.id == WorkspaceMember.workspace_id)
        .filter(
            WorkspaceMember.user_id == user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
            WorkspaceMember.role.in_([MemberRole.ADMIN.value, MemberRole.OWNER.value]),
            Workspace.is_active == 1,
        )
        .all()
    )
    if any(
        parse_security_preferences(member.workspace.security_preferences).get("require_admin_2fa")
        for member in memberships
    ):
        return True
    return bool(user.two_factor_enabled)


@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    try:
        user = authenticate_user(db, login_data.email, login_data.password)
    except AccountLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Conta temporariamente bloqueada. Tente novamente em {exc.retry_after_seconds} segundos.",
        )
    if user and _user_requires_2fa(db, user):
        if not user.two_factor_enabled or not user.two_factor_secret:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="2FA obrigatório. Configure a autenticação em dois fatores antes de continuar.",
            )
        if not login_data.otp_code:
            return TokenResponse(
                expires_in=0,
                requires_2fa=True,
                two_factor_token="required",
            )
        if not verify_totp_code(user.two_factor_secret, login_data.otp_code):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Código 2FA inválido",
            )

    try:
        result = authenticate(db, login_data)
    except AccountLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Conta temporariamente bloqueada. Tente novamente em {exc.retry_after_seconds} segundos.",
        )
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciais inválidas"
        )
    _log_security_event(db, user, "auth.login_succeeded")
    user_response = _build_user_response(user, db)
    result.user = user_response
    return result


@router.post("/refresh", response_model=TokenResponse)
def refresh(refresh_data: RefreshRequest, db: Session = Depends(get_db)):
    result = refresh_access_token(db, refresh_data.refresh_token)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token inválido ou expirado",
        )
    return result


@router.post("/logout")
def logout(
    logout_data: LogoutRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user_dep),
):
    if not revoke_token(db, logout_data.refresh_token):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Refresh token não encontrado ou já revogado",
        )
    return {"message": "Logout realizado"}


@router.get("/me", response_model=UserProfileResponse)
def get_me(
    current_user: User = Depends(get_current_user_dep),
    db: Session = Depends(get_db),
):
    return _build_user_profile_response(current_user, db)


@router.patch("/me", response_model=UserProfileResponse)
def update_me(
    profile_data: UserProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    update_data = profile_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)
    current_user.updated_at = _now_utc_naive()
    db.commit()
    db.refresh(current_user)
    return _build_user_profile_response(current_user, db)


@router.post("/me/avatar", response_model=UserProfileResponse)
async def upload_me_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    payload = await file.read()
    avatar_url: str | None = None
    previous_avatar_url = current_user.avatar_url
    try:
        extension = _get_avatar_extension(file.content_type)
        _validate_avatar_payload(payload)

        filename = build_avatar_storage_filename(current_user.id, extension, token=secrets.token_hex(12))
        avatar_url = store_avatar(
            filename=filename,
            payload=payload,
            content_type=file.content_type,
        )

        current_user.avatar_url = avatar_url
        current_user.updated_at = _now_utc_naive()
        db.commit()
        db.refresh(current_user)

        if previous_avatar_url and previous_avatar_url != avatar_url:
            delete_avatar(previous_avatar_url)

        return _build_user_profile_response(current_user, db)
    except Exception:
        db.rollback()
        if avatar_url:
            delete_avatar(avatar_url)
        raise
    finally:
        await file.close()


@router.delete("/me/avatar", response_model=UserProfileResponse)
def delete_me_avatar(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    previous_avatar_url = current_user.avatar_url
    current_user.avatar_url = None
    current_user.updated_at = _now_utc_naive()
    db.commit()
    db.refresh(current_user)

    if previous_avatar_url:
        delete_avatar(previous_avatar_url)

    return _build_user_profile_response(current_user, db)


@router.post("/change-password")
def change_password(
    password_data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not verify_password(password_data.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Senha atual incorreta",
        )
    current_user.password_hash = get_password_hash(password_data.new_password)
    current_user.updated_at = _now_utc_naive()
    db.commit()
    revoke_all_refresh_tokens(db, current_user.id)
    return {"message": "Senha alterada com sucesso"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email, User.is_active == True).first()
    if user:
        raw_token = create_password_reset_token(db, user)
        reset_url = f"{settings.APP_BASE_URL}/reset-password?token={raw_token}"
        try:
            send_password_reset_email(
                user.email,
                "Redefinição de senha",
                f"Use o link a seguir para redefinir sua senha (expira em 30 minutos):\n{reset_url}",
            )
        except Exception:
            pass
    return {"message": "Se o e-mail existir, enviaremos instruções de redefinição de senha."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = consume_password_reset_token(db, payload.token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token de redefinição inválido ou expirado",
        )
    user.password_hash = get_password_hash(payload.new_password)
    user.updated_at = _now_utc_naive()
    db.commit()
    revoke_all_refresh_tokens(db, user.id)
    return {"message": "Senha redefinida com sucesso"}


@router.post("/2fa/setup", response_model=TwoFactorSetupResponse)
def setup_two_factor(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    secret = current_user.two_factor_secret or generate_totp_secret()
    current_user.two_factor_secret = secret
    current_user.updated_at = _now_utc_naive()
    db.commit()
    return TwoFactorSetupResponse(
        secret=secret,
        otpauth_url=build_totp_uri(secret, current_user.email),
    )


@router.post("/2fa/confirm")
def confirm_two_factor(
    payload: TwoFactorConfirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not current_user.two_factor_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inicie o setup de 2FA antes de confirmar",
        )
    if not verify_totp_code(current_user.two_factor_secret, payload.otp_code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Código 2FA inválido",
        )
    current_user.two_factor_enabled = True
    current_user.updated_at = _now_utc_naive()
    db.commit()
    _log_security_event(db, current_user, "auth.2fa_enabled")
    return {"message": "2FA habilitado com sucesso"}


@router.post("/2fa/disable")
def disable_two_factor(
    payload: TwoFactorDisableRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not verify_password(payload.password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Senha inválida",
        )
    if current_user.two_factor_enabled and current_user.two_factor_secret:
        if not payload.otp_code or not verify_totp_code(current_user.two_factor_secret, payload.otp_code):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Código 2FA inválido",
            )
    current_user.two_factor_enabled = False
    current_user.two_factor_secret = None
    current_user.updated_at = _now_utc_naive()
    db.commit()
    _log_security_event(db, current_user, "auth.2fa_disabled")
    return {"message": "2FA desabilitado"}


@router.post("/register", response_model=TokenResponse)
def register(
    register_data: UserRegisterRequest,
    db: Session = Depends(get_db),
):
    existing_user = db.query(User).filter(User.email == register_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email já utilizado",
        )
    user = User(
        name=register_data.name,
        email=register_data.email,
        password_hash=get_password_hash(register_data.password),
        role="member",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    user_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    access_token = create_access_token(user_data)
    refresh_token = create_refresh_token(user_data)

    expires_at = _now_utc_naive() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    from app.models.user import RefreshToken
    from app.services.auth_service import _hash_token

    db_token = RefreshToken(user_id=user.id, token_hash=_hash_token(refresh_token), expires_at=expires_at)
    db.add(db_token)
    db.commit()

    workspace = Workspace(
        name=register_data.workspace_name or f"{register_data.name}'s Workspace",
        slug=f"ws-{user.id}",
        description=register_data.workspace_description,
        owner_id=user.id,
        cnpj=register_data.cnpj,
        legal_name=register_data.legal_name,
        billing_email=register_data.billing_email,
        phone_primary=register_data.workspace_phone_primary,
        phone_secondary=register_data.workspace_phone_secondary,
        address_zipcode=register_data.workspace_address_zipcode,
        address_street=register_data.workspace_address_street,
        address_number=register_data.workspace_address_number,
        address_complement=register_data.workspace_address_complement,
        address_district=register_data.workspace_address_district,
        address_city=register_data.workspace_address_city,
        address_state=register_data.workspace_address_state,
    )
    db.add(workspace)
    db.commit()
    db.refresh(workspace)

    membership = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=user.id,
        role=MemberRole.ADMIN.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=user.id,
    )
    db.add(membership)
    db.commit()

    if register_data.cpf:
        user.cpf = register_data.cpf
    if register_data.phone_primary:
        user.phone_primary = register_data.phone_primary
    if register_data.phone_secondary:
        user.phone_secondary = register_data.phone_secondary
    if register_data.address_zipcode:
        user.address_zipcode = register_data.address_zipcode
    if register_data.address_street:
        user.address_street = register_data.address_street
    if register_data.address_number:
        user.address_number = register_data.address_number
    if register_data.address_complement:
        user.address_complement = register_data.address_complement
    if register_data.address_district:
        user.address_district = register_data.address_district
    if register_data.address_city:
        user.address_city = register_data.address_city
    if register_data.address_state:
        user.address_state = register_data.address_state
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            bootstrap=build_bootstrap_context(db, user),
        ),
    )
