"""MockDetector shipping plausible Wai civic detections across 7 abnormality classes."""

from io import BytesIO
import random
from PIL import Image

from app.detectors.base import BaseDetector, DetectionResult


DETECTION_CATALOG: list[dict] = [
    {
        "type": "waterlogging",
        "title": "Blocked storm drain & waterlogging",
        "title_mr": "अवरुद्ध गटार व पाणी साचणे",
        "description": "Standing water accumulation detected along roadside drainage channel.",
        "label": "Blocked drain detected",
        "severity": "critical",
        "bbox": {"x": 22, "y": 44, "w": 48, "h": 40},
    },
    {
        "type": "garbage_overflow",
        "title": "Waste bin overflow at collection point",
        "title_mr": "कचरा कुंडी ओव्हरफ्लो",
        "description": "Municipal waste bin overflow spilling onto pedestrian curb.",
        "label": "Overflowing bin",
        "severity": "warning",
        "bbox": {"x": 35, "y": 36, "w": 32, "h": 46},
    },
    {
        "type": "road_blockage",
        "title": "Market hour road blockage detected",
        "title_mr": "रस्ता वाहतूक अडथळा",
        "description": "Vehicle and vendor cluster obstructing primary municipal carriageway.",
        "label": "Road blockage",
        "severity": "warning",
        "bbox": {"x": 26, "y": 38, "w": 44, "h": 42},
    },
    {
        "type": "illegal_parking",
        "title": "No-parking zone vehicle obstruction",
        "title_mr": "नो-पार्किंग क्षेत्रात वाहन उभे",
        "description": "Unattended vehicle parked inside designated emergency clearance lane.",
        "label": "Illegal parking",
        "severity": "warning",
        "bbox": {"x": 18, "y": 48, "w": 36, "h": 34},
    },
    {
        "type": "crowd_gathering",
        "title": "Dense pedestrian crowd gathering",
        "title_mr": "गर्दीचा उच्च दाब",
        "description": "High pedestrian density observed near temple ghat / market crossing.",
        "label": "Crowd gathering",
        "severity": "info",
        "bbox": {"x": 20, "y": 32, "w": 55, "h": 46},
    },
    {
        "type": "fire_smoke",
        "title": "Smoke plume detected near roadside",
        "title_mr": "धूर व आगीचा संशय",
        "description": "Visible smoke plume flagged near municipal roadside area.",
        "label": "Fire / smoke detected",
        "severity": "critical",
        "bbox": {"x": 42, "y": 22, "w": 30, "h": 36},
    },
    {
        "type": "pothole",
        "title": "Road surface pothole hazard",
        "title_mr": "रस्त्यावरील खड्डा",
        "description": "Deep carriageway depression posing two-wheeler traffic risk.",
        "label": "Pothole hazard",
        "severity": "warning",
        "bbox": {"x": 34, "y": 60, "w": 28, "h": 22},
    },
]


class MockDetector(BaseDetector):
    """Deterministic/stochastic mock detector for local testing and camera simulation."""

    name = "mock-detector-v1"

    def __init__(self, detection_probability: float = 0.25) -> None:
        self.detection_probability = detection_probability

    def detect(
        self,
        image_bytes: bytes,
        camera_id: str,
        force_detect: bool = False,
    ) -> list[DetectionResult]:
        # Validate image readability using Pillow just like a real vision pipeline
        if image_bytes:
            try:
                with Image.open(BytesIO(image_bytes)) as img:
                    _ = img.size
            except Exception:
                pass

        if not force_detect and random.random() > self.detection_probability:
            return []

        # Map certain well-known Wai cameras to realistic domain scenes when possible
        if camera_id == "CAM-WAI-04":
            tpl = DETECTION_CATALOG[0]  # waterlogging
        elif camera_id == "CAM-WAI-31":
            tpl = DETECTION_CATALOG[1]  # garbage_overflow
        elif camera_id == "CAM-WAI-01":
            tpl = DETECTION_CATALOG[2]  # road_blockage
        else:
            tpl = random.choice(DETECTION_CATALOG)

        confidence = round(random.uniform(0.81, 0.96), 2)
        bbox = {**tpl["bbox"], "label": tpl["label"]}
        return [
            DetectionResult(
                type=tpl["type"],
                title=tpl["title"],
                title_mr=tpl["title_mr"],
                description=f"{tpl['description']} ({camera_id}).",
                confidence=confidence,
                bounding_box=bbox,
                severity=tpl["severity"],
            )
        ]
