from __future__ import annotations

import json
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse

try:
    from minio import Minio
    from minio.error import S3Error
except ImportError:  # MinIO is optional when local storage is selected.
    Minio = None

    class S3Error(Exception):
        pass

from app.config import settings

LOCAL_AVATAR_PUBLIC_PREFIX = "/api/v1/uploads/avatars"
LOCAL_AVATAR_UPLOADS_DIR = Path(settings.UPLOADS_DIR).resolve() / "avatars"

_minio_client: Minio | None = None
_minio_bucket_ready = False


def build_avatar_storage_filename(user_id: int, extension: str, token: str) -> str:
    return f"user-{user_id}-{token}.{extension}"


def store_avatar(*, filename: str, payload: bytes, content_type: str | None) -> str:
    if _uses_minio_storage():
        return _store_avatar_in_minio(filename=filename, payload=payload, content_type=content_type)
    return _store_avatar_locally(filename=filename, payload=payload)


def delete_avatar(avatar_url: str | None) -> None:
    if not avatar_url:
        return

    if avatar_url.startswith(f"{LOCAL_AVATAR_PUBLIC_PREFIX}/"):
        avatar_path = _resolve_local_avatar_file_path(avatar_url)
        if avatar_path and avatar_path.exists():
            avatar_path.unlink(missing_ok=True)
        return

    object_name = _extract_minio_object_name(avatar_url)
    if object_name and _uses_minio_storage():
        _remove_minio_object(object_name)


def _uses_minio_storage() -> bool:
    return settings.STORAGE_PROVIDER.strip().lower() == "minio"


def _store_avatar_locally(*, filename: str, payload: bytes) -> str:
    LOCAL_AVATAR_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    avatar_path = LOCAL_AVATAR_UPLOADS_DIR / filename
    avatar_path.write_bytes(payload)
    return f"{LOCAL_AVATAR_PUBLIC_PREFIX}/{filename}"


def _resolve_local_avatar_file_path(avatar_url: str) -> Path | None:
    filename = Path(urlparse(avatar_url).path).name
    if not filename:
        return None
    return LOCAL_AVATAR_UPLOADS_DIR / filename


def _store_avatar_in_minio(*, filename: str, payload: bytes, content_type: str | None) -> str:
    client = _get_minio_client()
    _ensure_minio_bucket(client)
    client.put_object(
        settings.MINIO_BUCKET,
        filename,
        BytesIO(payload),
        length=len(payload),
        content_type=content_type or "application/octet-stream",
    )
    return _build_minio_public_url(filename)


def _remove_minio_object(object_name: str) -> None:
    try:
        client = _get_minio_client()
        client.remove_object(settings.MINIO_BUCKET, object_name)
    except S3Error:
        return


def _build_minio_public_url(object_name: str) -> str:
    return f"{settings.MINIO_PUBLIC_ENDPOINT.rstrip('/')}/{settings.MINIO_BUCKET}/{object_name}"


def _extract_minio_object_name(avatar_url: str) -> str | None:
    parsed = urlparse(avatar_url)
    if not parsed.path:
        return None

    bucket_prefix = f"/{settings.MINIO_BUCKET}/"
    if not parsed.path.startswith(bucket_prefix):
        return None

    object_name = parsed.path[len(bucket_prefix) :]
    return object_name or None


def _get_minio_client() -> Minio:
    global _minio_client
    if Minio is None:
        raise RuntimeError("SDK MinIO não instalado para STORAGE_PROVIDER=minio")
    if _minio_client is None:
        _minio_client = Minio(
            settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
        )
    return _minio_client


def _ensure_minio_bucket(client: Minio) -> None:
    global _minio_bucket_ready
    if _minio_bucket_ready:
        return

    bucket = settings.MINIO_BUCKET
    if not client.bucket_exists(bucket):
        client.make_bucket(bucket)

    client.set_bucket_policy(bucket, _build_public_read_policy(bucket))
    _minio_bucket_ready = True


def _build_public_read_policy(bucket_name: str) -> str:
    return json.dumps(
        {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Principal": {"AWS": ["*"]},
                    "Action": ["s3:GetObject"],
                    "Resource": [f"arn:aws:s3:::{bucket_name}/*"],
                }
            ],
        }
    )
