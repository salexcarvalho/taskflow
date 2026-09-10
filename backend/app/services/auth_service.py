from datetime import UTC, datetime, timedelta
from typing import Optional
from jose import jwt, JWTError
import base64
import bcrypt
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote
import uuid
from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import User, RefreshToken, PasswordResetToken
from app.schemas.auth import LoginRequest, TokenResponse

MAX_FAILED_LOGIN_ATTEMPTS = 5
LOGIN_LOCKOUT_MINUTES = 15
PASSWORD_RESET_TOKEN_EXPIRE_MINUTES = 30


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode(), hashed_password.encode())


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def generate_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def build_totp_uri(secret: str, email: str, issuer: str = "Sistema") -> str:
    label = quote(f"{issuer}:{email}")
    return f"otpauth://totp/{label}?secret={secret}&issuer={quote(issuer)}&algorithm=SHA1&digits=6&period=30"


def _totp_code(secret: str, counter: int) -> str:
    padded = secret + ("=" * ((8 - len(secret) % 8) % 8))
    key = base64.b32decode(padded.upper())
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(value % 1_000_000).zfill(6)


def verify_totp_code(secret: str, code: str, window: int = 1) -> bool:
    normalized = "".join(ch for ch in str(code or "") if ch.isdigit())
    if len(normalized) != 6:
        return False
    counter = int(time.time() // 30)
    return any(
        hmac.compare_digest(_totp_code(secret, counter + drift), normalized)
        for drift in range(-window, window + 1)
    )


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


class AccountLockedError(Exception):
    def __init__(self, retry_after_seconds: int):
        self.retry_after_seconds = retry_after_seconds
        super().__init__("Conta temporariamente bloqueada por excesso de tentativas")


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        return None

    if user.locked_until and user.locked_until > _now_utc_naive():
        retry_after = int((user.locked_until - _now_utc_naive()).total_seconds())
        raise AccountLockedError(retry_after_seconds=max(retry_after, 1))

    if not verify_password(password, user.password_hash):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
            user.locked_until = _now_utc_naive() + timedelta(minutes=LOGIN_LOCKOUT_MINUTES)
            user.failed_login_attempts = 0
        db.commit()
        return None

    if user.failed_login_attempts or user.locked_until:
        user.failed_login_attempts = 0
        user.locked_until = None
        db.commit()

    return user


def authenticate(db: Session, login_data: LoginRequest) -> Optional[TokenResponse]:
    user = authenticate_user(db, login_data.email, login_data.password)
    if not user:
        return None

    return issue_tokens_for_user(db, user)


def issue_tokens_for_user(db: Session, user: User) -> TokenResponse:
    """Issue and persist a token pair for an already authenticated user."""

    user_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    access_token = create_access_token(user_data)
    refresh_token = create_refresh_token(user_data)

    expires_at = _now_utc_naive() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    db_token = RefreshToken(user_id=user.id, token_hash=_hash_token(refresh_token), expires_at=expires_at)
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
        db.query(RefreshToken).filter(RefreshToken.token_hash == _hash_token(refresh_token)).first()
    )
    if not token_db or token_db.expires_at < _now_utc_naive():
        return None

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        return None

    db.delete(token_db)
    db.commit()

    user_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    new_access_token = create_access_token(user_data)
    new_refresh_token = create_refresh_token(user_data)

    expires_at = _now_utc_naive() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    db_token = RefreshToken(
        user_id=user.id, token_hash=_hash_token(new_refresh_token), expires_at=expires_at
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
        db.query(RefreshToken).filter(RefreshToken.token_hash == _hash_token(refresh_token)).first()
    )
    if token_db:
        db.delete(token_db)
        db.commit()
        return True
    return False


def revoke_all_refresh_tokens(db: Session, user_id: int) -> None:
    db.query(RefreshToken).filter(RefreshToken.user_id == user_id).delete()
    db.commit()


def create_password_reset_token(db: Session, user: User) -> str:
    raw_token = secrets.token_urlsafe(32)
    expires_at = _now_utc_naive() + timedelta(minutes=PASSWORD_RESET_TOKEN_EXPIRE_MINUTES)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_token(raw_token),
            expires_at=expires_at,
        )
    )
    db.commit()
    return raw_token


def consume_password_reset_token(db: Session, raw_token: str) -> Optional[User]:
    token_db = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == _hash_token(raw_token))
        .first()
    )
    if not token_db or token_db.used_at is not None or token_db.expires_at < _now_utc_naive():
        return None

    user = db.query(User).filter(User.id == token_db.user_id, User.is_active.is_(True)).first()
    if not user:
        return None

    token_db.used_at = _now_utc_naive()
    db.commit()
    return user


def get_current_user(db: Session, token: str) -> Optional[User]:
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    return user
