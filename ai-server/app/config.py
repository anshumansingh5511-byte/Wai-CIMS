"""Configuration for Wai CIMS AI Analytics Server."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
SNAPSHOTS_DIR = BASE_DIR / "snapshots"


class AISettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Wai CIMS AI Analytics Server"
    AI_INGEST_API_KEY: str = "wai-ai-ingest-key-dev-change-in-prod"
    CIMS_SERVER_URL: str = "http://localhost:8000"
    CIMS_INGEST_API_KEY: str = "wai-cims-ingest-key-dev-change-in-prod"

    # Detector selection: "mock" or "yolo"
    AI_DETECTOR_MODE: str = "mock"
    AI_YOLO_MODEL_PATH: str = "/models/wai-civic-yolov8.pt"
    AI_CONFIDENCE_THRESHOLD: float = 0.72
    MOCK_DETECTION_PROBABILITY: float = 0.25


@lru_cache
def get_ai_settings() -> AISettings:
    return AISettings()
