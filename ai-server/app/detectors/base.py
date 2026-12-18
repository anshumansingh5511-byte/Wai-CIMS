"""Pluggable detector interface for Wai CIMS AI Analytics Server."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class DetectionResult:
    """Normalized abnormality detection produced by any model backend."""

    type: str  # garbage_overflow | waterlogging | road_blockage | illegal_parking | crowd_gathering | fire_smoke | pothole
    title: str
    title_mr: str
    description: str
    confidence: float
    bounding_box: dict  # {"x": float, "y": float, "w": float, "h": float, "label": str}
    severity: str  # critical | warning | info


class BaseDetector(ABC):
    """Interface that all AI abnormality detectors must implement."""

    name: str = "base"

    @abstractmethod
    def detect(
        self,
        image_bytes: bytes,
        camera_id: str,
        force_detect: bool = False,
    ) -> list[DetectionResult]:
        """Run abnormality detection on raw image bytes for the given camera."""
        raise NotImplementedError
