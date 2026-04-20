from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite:///./taskflow.db"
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


settings = Settings()
