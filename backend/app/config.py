from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DATABASE_NAME = "".join(("task", "flow"))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = (
        f"postgresql+psycopg://{DEFAULT_DATABASE_NAME}:{DEFAULT_DATABASE_NAME}@localhost:5432/{DEFAULT_DATABASE_NAME}"
    )
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    AUTO_INIT_DB: bool = False
    ENABLE_DEFAULT_ADMIN_SEED: bool = False
    DEFAULT_ADMIN_EMAIL: str = ""
    DEFAULT_ADMIN_PASSWORD: str = ""
    BACKEND_CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:3200,http://127.0.0.1:3200,"
        "http://localhost:5173,http://127.0.0.1:5173"
    )
    BACKEND_CORS_ALLOW_REGEX: str = r"https?://(localhost|127\.0\.0\.1)(:\d+)?$"

    APP_BASE_URL: str = "http://localhost:3200"
    APP_ENV: str = "development"
    ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS: bool = False
    STORAGE_PROVIDER: str = "local"
    UPLOADS_DIR: str = "uploads"
    MINIO_ENDPOINT: str = "localhost:9009"
    MINIO_PUBLIC_ENDPOINT: str = "http://localhost:9009"
    MINIO_ACCESS_KEY: str = ""
    MINIO_SECRET_KEY: str = ""
    MINIO_BUCKET: str = "taskflow-avatars"
    MINIO_SECURE: bool = False

    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    STRIPE_PRICE_ID: str = ""
    STRIPE_PUBLISHABLE_KEY: str = ""
    STRIPE_ALLOW_INSECURE_WEBHOOKS: bool = True

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_TLS: bool = True

    NOTIFICATION_OUTBOX_WORKER_ENABLED: bool = False
    NOTIFICATION_OUTBOX_WORKER_INTERVAL_SECONDS: int = 30
    NOTIFICATION_OUTBOX_WORKER_BATCH_SIZE: int = 50


settings = Settings()

_INSECURE_DEFAULTS = {"dev-secret-key-change-in-production", "secret", "changeme", ""}
if settings.APP_ENV == "production" and settings.SECRET_KEY in _INSECURE_DEFAULTS:
    raise RuntimeError(
        "SECRET_KEY must be set to a strong random value in production. "
        "Generate one with: python3 -c \"import secrets; print(secrets.token_hex(32))\""
    )
