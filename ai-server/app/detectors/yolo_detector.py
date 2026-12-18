"""Placeholder adapter for plugging in a real YOLO / ONNX / PyTorch vision model."""

from io import BytesIO
from PIL import Image

from app.detectors.base import BaseDetector, DetectionResult


# Map YOLO custom class names -> Wai CIMS normalized event schema
YOLO_CLASS_MAP: dict[str, dict] = {
    "garbage_overflow": {
        "title": "Waste bin overflow at collection point",
        "title_mr": "कचरा कुंडी ओव्हरफ्लो",
        "severity": "warning",
    },
    "waterlogging": {
        "title": "Blocked storm drain & waterlogging",
        "title_mr": "अवरुद्ध गटार व पाणी साचणे",
        "severity": "critical",
    },
    "road_blockage": {
        "title": "Road blockage detected",
        "title_mr": "रस्ता अडथळा",
        "severity": "warning",
    },
    "illegal_parking": {
        "title": "Illegal parking obstruction",
        "title_mr": "बेकायदेशीर पार्किंग",
        "severity": "warning",
    },
    "crowd_gathering": {
        "title": "Dense crowd gathering",
        "title_mr": "मोठी गर्दी",
        "severity": "info",
    },
    "fire_smoke": {
        "title": "Fire or smoke detected",
        "title_mr": "आग किंवा धूर",
        "severity": "critical",
    },
    "pothole": {
        "title": "Road pothole detected",
        "title_mr": "रस्त्यावरील खड्डा",
        "severity": "warning",
    },
}


class YOLODetector(BaseDetector):
    """
    Real YOLO model adapter.

    HOW TO PLUG IN A REAL MODEL:
    1. Install `ultralytics` in `ai-server/requirements.txt` and mount your `.pt` or `.onnx` weights.
    2. Set `AI_DETECTOR_MODE=yolo` and `AI_YOLO_MODEL_PATH=/models/wai-civic-yolov8.pt`.
    3. Load the weights in `__init__` and convert `model.predict(img)` boxes into `DetectionResult`
       objects using normalized 0..100 percentage coordinates for `bounding_box`.
    """

    name = "yolo-detector-stub"

    def __init__(self, model_path: str, confidence_threshold: float = 0.72) -> None:
        self.model_path = model_path
        self.confidence_threshold = confidence_threshold
        self._model = None

        # Example real integration:
        # from ultralytics import YOLO
        # self._model = YOLO(model_path)

    def detect(
        self,
        image_bytes: bytes,
        camera_id: str,
        force_detect: bool = False,
    ) -> list[DetectionResult]:
        if self._model is None:
            raise RuntimeError(
                f"YOLODetector is configured ({self.model_path}) but no model weights/runtime are loaded. "
                "See README.md 'Plugging in a Real AI Model' or set AI_DETECTOR_MODE=mock."
            )

        with Image.open(BytesIO(image_bytes)) as img:
            width, height = img.size
            results = self._model.predict(img, conf=self.confidence_threshold, verbose=False)

        detections: list[DetectionResult] = []
        for res in results:
            for box in res.boxes:
                cls_name = res.names[int(box.cls[0])]
                if cls_name not in YOLO_CLASS_MAP:
                    continue
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                meta = YOLO_CLASS_MAP[cls_name]
                detections.append(
                    DetectionResult(
                        type=cls_name,
                        title=meta["title"],
                        title_mr=meta["title_mr"],
                        description=f"Detected {cls_name} on {camera_id} via YOLO.",
                        confidence=round(float(box.conf[0]), 2),
                        bounding_box={
                            "x": round((x1 / width) * 100, 1),
                            "y": round((y1 / height) * 100, 1),
                            "w": round(((x2 - x1) / width) * 100, 1),
                            "h": round(((y2 - y1) / height) * 100, 1),
                            "label": meta["title"],
                        },
                        severity=meta["severity"],
                    )
                )
        return detections
