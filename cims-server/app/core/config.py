"""Core configuration for Wai CIMS backend."""

from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent
MEDIA_DIR = BASE_DIR / "media"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Wai CIMS Server"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Database: PostgreSQL in Docker/production; SQLite default for zero-config local dev
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'wai_cims_dev.db').as_posix()}"

    # Security / Auth
    JWT_SECRET_KEY: str = "change-this-in-production-wai-cims-super-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    DEV_MOCK_OTP: str = "123456"
    OTP_RATE_LIMIT_PER_MINUTE: int = 5
    CIMS_INGEST_API_KEY: str = "wai-cims-ingest-key-dev-change-in-prod"

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost:8080"

    # Operational defaults
    SNAPSHOT_INTERVAL_SECONDS: int = 120
    RETENTION_DAYS: int = 30
    AI_SERVER_URL: str = "http://localhost:8001"
    CAMERA_STREAM_PROTOCOL: str = "HLS"
    WAI_TO_STPI_VPN_MODE: str = "site-to-site-ipsec"

    # HTTPS / Proxy readiness
    HTTPS_REDIRECT: bool = False
    TRUSTED_PROXY_HEADERS: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
