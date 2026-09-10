from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DATABASE_NAME = "".join(("task", "flow"))
DEV_SECRET_KEY_PLACEHOLDER = "dev-secret-key-change-in-production"
UNSAFE_SECRET_MARKERS = ("change-me", "replace-me", "placeholder", "example", "changeme")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = (
        f"postgresql+psycopg://{DEFAULT_DATABASE_NAME}:{DEFAULT_DATABASE_NAME}@localhost:5432/{DEFAULT_DATABASE_NAME}"
    )
    SECRET_KEY: str = DEV_SECRET_KEY_PLACEHOLDER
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
    # Raiz permitida para o import de cenários de teste via API. Vazio
    # desabilita a rota — o script CLI continua funcionando sem isso.
    TEST_SCENARIOS_ROOT: str = ""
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
    STRIPE_ALLOW_INSECURE_WEBHOOKS: bool = False

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_TLS: bool = True

    NOTIFICATION_OUTBOX_WORKER_ENABLED: bool = False
    NOTIFICATION_OUTBOX_WORKER_INTERVAL_SECONDS: int = 30
    NOTIFICATION_OUTBOX_WORKER_BATCH_SIZE: int = 50

    MCP_ALLOW_QUERY_TOKEN: bool = False


settings = Settings()


def _is_development(env_value: str) -> bool:
    return str(env_value or "").strip().lower() in {"development", "dev", "local", "test", "testing"}


def _is_unsafe_secret(secret: str) -> bool:
    normalized = str(secret or "").strip().lower()
    return (
        len(normalized) < 32
        or normalized == DEV_SECRET_KEY_PLACEHOLDER
        or any(marker in normalized for marker in UNSAFE_SECRET_MARKERS)
    )


if not _is_development(settings.APP_ENV):
    if _is_unsafe_secret(settings.SECRET_KEY):
        raise RuntimeError(
            f"SECRET_KEY ausente, curta ou usando placeholder em APP_ENV={settings.APP_ENV!r}. "
            "Configure SECRET_KEY com uma chave forte e única antes de subir o backend. "
            "Os defaults inseguros só são permitidos com APP_ENV=development."
        )
    if settings.STRIPE_ALLOW_INSECURE_WEBHOOKS:
        raise RuntimeError(
            f"STRIPE_ALLOW_INSECURE_WEBHOOKS=True em APP_ENV={settings.APP_ENV!r}. "
            "Configure STRIPE_WEBHOOK_SECRET e mantenha STRIPE_ALLOW_INSECURE_WEBHOOKS=False. "
            "Webhooks sem assinatura só são permitidos com APP_ENV=development."
        )
