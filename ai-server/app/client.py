"""HTTP client forwarding AI analytics results from ai-server to cims-server."""

from datetime import datetime, timezone
import httpx

from app.config import get_ai_settings
from app.detectors.base import DetectionResult


async def post_detection_event(
    camera_id: str,
    snapshot_url: str,
    detection: DetectionResult,
    captured_at: datetime | None = None,
) -> dict | None:
    """Send a detected abnormality event to cims-server."""
    settings = get_ai_settings()
    url = f"{settings.CIMS_SERVER_URL.rstrip('/')}/api/v1/ingest/events"
    payload = {
        "camera_id": camera_id,
        "snapshot_url": snapshot_url,
        "captured_at": (captured_at or datetime.now(timezone.utc)).isoformat(),
        "type": detection.type,
        "title": detection.title,
        "title_mr": detection.title_mr,
        "description": detection.description,
        "confidence": detection.confidence,
        "bounding_box": detection.bounding_box,
        "severity": detection.severity,
    }
    headers = {"X-API-Key": settings.CIMS_INGEST_API_KEY}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
        return resp.json()


async def post_camera_heartbeat(
    camera_id: str,
    snapshot_url: str | None = None,
    captured_at: datetime | None = None,
) -> None:
    """Update camera snapshot timestamp on cims-server when no anomaly was detected."""
    settings = get_ai_settings()
    url = f"{settings.CIMS_SERVER_URL.rstrip('/')}/api/v1/ingest/heartbeat"
    payload = {
        "camera_id": camera_id,
        "snapshot_url": snapshot_url,
        "captured_at": (captured_at or datetime.now(timezone.utc)).isoformat(),
    }
    headers = {"X-API-Key": settings.CIMS_INGEST_API_KEY}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
