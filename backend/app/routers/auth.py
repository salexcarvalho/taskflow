from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import UTC, datetime, timedelta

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
)
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.services.auth_service import (
    authenticate,
    refresh_access_token,
    revoke_token,
    get_password_hash,
    verify_password,
    create_access_token,
    create_refresh_token,
)
from app.services.authorization_service import get_current_user_dep
from app.services.bootstrap_service import build_bootstrap_context

router = APIRouter(prefix="/auth", tags=["auth"])


def _build_user_response(user: User, db: Session) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        bootstrap=build_bootstrap_context(db, user),
    )


def _build_user_profile_response(user: User, db: Session) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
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


@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    result = authenticate(db, login_data)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciais inválidas"
        )
    user = db.query(User).filter(User.email == login_data.email).first()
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
    return {"message": "Senha alterada com sucesso"}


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

    expires_at = _now_utc_naive() + timedelta(days=7)
    from app.models.user import RefreshToken

    db_token = RefreshToken(user_id=user.id, token=refresh_token, expires_at=expires_at)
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
        role=MemberRole.OWNER.value,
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
        expires_in=30 * 60,
        user=UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            bootstrap=build_bootstrap_context(db, user),
        ),
    )
