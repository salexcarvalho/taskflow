from datetime import UTC, datetime, timedelta
from typing import Optional
from jose import jwt, JWTError
import bcrypt
import uuid
from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import User, RefreshToken
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode(), hashed_password.encode())


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    issued_at = _now_utc_naive()
    expire = issued_at + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update(
        {
            "iat": issued_at,
            "exp": expire,
            "jti": str(uuid.uuid4()),
            "type": "access",
        }
    )
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict) -> str:
    to_encode = data.copy()
    issued_at = _now_utc_naive()
    expire = issued_at + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update(
        {
            "iat": issued_at,
            "exp": expire,
            "jti": str(uuid.uuid4()),
            "type": "refresh",
        }
    )
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        return payload
    except JWTError:
        return None


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def authenticate(db: Session, login_data: LoginRequest) -> Optional[TokenResponse]:
    user = authenticate_user(db, login_data.email, login_data.password)
    if not user:
        return None

    user_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    access_token = create_access_token(user_data)
    refresh_token = create_refresh_token(user_data)

    expires_at = _now_utc_naive() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    db_token = RefreshToken(user_id=user.id, token=refresh_token, expires_at=expires_at)
    db.add(db_token)
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


def refresh_access_token(db: Session, refresh_token: str) -> Optional[TokenResponse]:
    payload = decode_token(refresh_token)
    if not payload or payload.get("type") != "refresh":
        return None

    token_db = (
        db.query(RefreshToken).filter(RefreshToken.token == refresh_token).first()
    )
    if not token_db or token_db.expires_at < _now_utc_naive():
        return None

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        return None

    db.delete(token_db)
    db.commit()

    user_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    new_access_token = create_access_token(user_data)
    new_refresh_token = create_refresh_token(user_data)

    expires_at = _now_utc_naive() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    db_token = RefreshToken(
        user_id=user.id, token=new_refresh_token, expires_at=expires_at
    )
    db.add(db_token)
    db.commit()

    return TokenResponse(
        access_token=new_access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


def revoke_token(db: Session, refresh_token: str) -> bool:
    token_db = (
        db.query(RefreshToken).filter(RefreshToken.token == refresh_token).first()
    )
    if token_db:
        db.delete(token_db)
        db.commit()
        return True
    return False


def get_current_user(db: Session, token: str) -> Optional[User]:
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    return user
