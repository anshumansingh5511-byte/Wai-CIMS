"""Tests for ai-server pluggable detector and snapshot ingest."""

from io import BytesIO
from pathlib import Path
import sys
from fastapi.testclient import TestClient
from PIL import Image

AI_ROOT = Path(__file__).resolve().parent.parent
if str(AI_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_ROOT))

from app.config import get_ai_settings
from app.detectors.mock_detector import DETECTION_CATALOG, MockDetector
from app.main import app


def test_mock_detector_returns_plausible_detections():
    img = Image.new("RGB", (64, 64), color=(200, 180, 160))
    buf = BytesIO()
    img.save(buf, format="PNG")
    raw = buf.getvalue()

    detector = MockDetector(detection_probability=1.0)
    results = detector.detect(raw, camera_id="CAM-WAI-04", force_detect=True)
    assert len(results) == 1
    det = results[0]
    assert det.type == "waterlogging"
    assert 0.7 <= det.confidence <= 1.0
    assert set(det.bounding_box.keys()) == {"x", "y", "w", "h", "label"}
    assert len(DETECTION_CATALOG) == 7


def test_ai_snapshot_endpoint_requires_api_key():
    tc = TestClient(app)
    img_bytes = BytesIO(b"\x89PNG\r\n\x1a\n" + b"0" * 32)
    unauth = tc.post(
        "/api/v1/ingest/snapshot",
        data={"camera_id": "CAM-WAI-01"},
        files={"image": ("snap.png", img_bytes, "image/png")},
    )
    assert unauth.status_code == 401

    settings = get_ai_settings()
    img_bytes.seek(0)
    ok = tc.post(
        "/api/v1/ingest/snapshot",
        data={"camera_id": "CAM-WAI-04", "force_detect": "true", "sample_url": "/media/snapshots/cam_04_ghat_waterlogging.png"},
        files={"image": ("snap.png", img_bytes, "image/png")},
        headers={"X-API-Key": settings.AI_INGEST_API_KEY},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["camera_id"] == "CAM-WAI-04"
    assert body["detections_count"] == 1
