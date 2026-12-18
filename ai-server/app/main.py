"""Separate FastAPI service for Wai CIMS AI snapshot inference."""

from datetime import datetime, timezone
import hmac
from pathlib import Path
import uuid

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile, status
from fastapi.staticfiles import StaticFiles

from app.client import post_camera_heartbeat, post_detection_event
from app.config import SNAPSHOTS_DIR, get_ai_settings
from app.detectors.base import BaseDetector
from app.detectors.mock_detector import MockDetector
from app.detectors.yolo_detector import YOLODetector


def build_detector() -> BaseDetector:
    settings = get_ai_settings()
    if settings.AI_DETECTOR_MODE.lower() == "yolo":
        return YOLODetector(
            model_path=settings.AI_YOLO_MODEL_PATH,
            confidence_threshold=settings.AI_CONFIDENCE_THRESHOLD,
        )
    return MockDetector(detection_probability=settings.MOCK_DETECTION_PROBABILITY)


def require_ai_api_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")) -> str:
    settings = get_ai_settings()
    if not x_api_key or not hmac.compare_digest(x_api_key, settings.AI_INGEST_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing AI ingest API key",
        )
    return x_api_key


SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)
detector: BaseDetector = build_detector()

app = FastAPI(
    title=get_ai_settings().APP_NAME,
    version="1.0.0",
    docs_url="/api/v1/docs",
    openapi_url="/api/v1/openapi.json",
)
app.mount("/snapshots", StaticFiles(directory=str(SNAPSHOTS_DIR)), name="snapshots")


@app.get("/health")
def health():
    settings = get_ai_settings()
    return {
        "status": "ok",
        "service": "ai-server",
        "detector": detector.name,
        "mode": settings.AI_DETECTOR_MODE,
    }


@app.post("/api/v1/ingest/snapshot")
async def ingest_snapshot(
    camera_id: str = Form(...),
    captured_at: str | None = Form(default=None),
    sample_url: str | None = Form(default=None),
    force_detect: bool = Form(default=False),
    image: UploadFile = File(...),
    _api_key: str = Depends(require_ai_api_key),
):
    """
    Receive periodic CCTV snapshot from a camera/simulator, run pluggable detector,
    and forward abnormalities to cims-server.
    """
    settings = get_ai_settings()
    raw_bytes = await image.read()
    suffix = Path(image.filename or "frame.png").suffix.lower() or ".png"
    filename = f"{camera_id}_{uuid.uuid4().hex[:8]}{suffix}"
    SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    (SNAPSHOTS_DIR / filename).write_bytes(raw_bytes)

    # Prefer shared/proxied URL so web clients can render the snapshot regardless of container host
    snapshot_url = sample_url if sample_url else f"/ai-snapshots/{filename}"
    ts = datetime.fromisoformat(captured_at) if captured_at else datetime.now(timezone.utc)

    detections = detector.detect(raw_bytes, camera_id=camera_id, force_detect=force_detect)
    accepted = [d for d in detections if d.confidence >= settings.AI_CONFIDENCE_THRESHOLD]

    forwarded_events = []
    for det in accepted:
        try:
            evt = await post_detection_event(
                camera_id=camera_id,
                snapshot_url=snapshot_url,
                detection=det,
                captured_at=ts,
            )
            if evt:
                forwarded_events.append(evt)
        except Exception as exc:
            # Keep processing resilient if cims-server is temporarily unreachable
            forwarded_events.append({"error": str(exc), "type": det.type})

    if not accepted:
        try:
            await post_camera_heartbeat(camera_id=camera_id, snapshot_url=snapshot_url, captured_at=ts)
        except Exception:
            pass

    return {
        "camera_id": camera_id,
        "detector": detector.name,
        "snapshot_url": snapshot_url,
        "detections_count": len(accepted),
        "events": forwarded_events,
    }
