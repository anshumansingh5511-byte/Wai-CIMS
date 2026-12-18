"""Service-to-service ingest endpoints (ai-server -> cims-server)."""

from datetime import datetime, timezone
import random
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_ingest_api_key
from app.models.entities import AbnormalityEvent, Camera, Snapshot
from app.schemas.schemas import IngestEventIn, IngestHeartbeatIn, OpsEventOut
from app.services.ws_manager import ws_manager


router = APIRouter(prefix="/ingest", tags=["Service Ingest"])

CATEGORY_BY_TYPE = {
    "waterlogging": "water",
    "road_blockage": "traffic",
    "illegal_parking": "traffic",
    "garbage_overflow": "waste",
    "crowd_gathering": "safety",
    "fire_smoke": "safety",
    "pothole": "infrastructure",
}


@router.post("/events", response_model=OpsEventOut, status_code=status.HTTP_201_CREATED)
async def ingest_ai_event(
    payload: IngestEventIn,
    _api_key: str = Depends(require_ingest_api_key),
    db: Session = Depends(get_db),
):
    """Receive an AI abnormality detection from ai-server and notify operators in real time."""
    cam = db.get(Camera, payload.camera_id)
    if cam is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Camera {payload.camera_id} not found",
        )

    now = payload.captured_at or datetime.now(timezone.utc)
    snap = Snapshot(
        id=f"SNP-{uuid.uuid4().hex[:10].upper()}",
        camera_id=cam.id,
        image_url=payload.snapshot_url,
        captured_at=now,
    )
    db.add(snap)

    cam.last_snapshot_at = now
    cam.status = "online"
    cam.snapshot_preview_url = payload.snapshot_url

    evt_id = f"EVT-{random.randint(9100, 9999)}"
    while db.get(AbnormalityEvent, evt_id) is not None:
        evt_id = f"EVT-{random.randint(9100, 9999)}"

    category = CATEGORY_BY_TYPE.get(payload.type, "safety")
    evt = AbnormalityEvent(
        id=evt_id,
        type=payload.type,
        category=category,
        title=payload.title,
        title_mr=payload.title_mr,
        description=payload.description,
        area=f"{cam.name}, {cam.ward}",
        camera_id=cam.id,
        snapshot_id=snap.id,
        confidence=payload.confidence,
        bounding_box=payload.bounding_box,
        severity=payload.severity,
        status="detected",
        published_to_citizens=False,
        timeline=[
            {
                "step": "captured",
                "title": "Photo captured",
                "description": f"Scheduled snapshot from {cam.id}.",
                "timestamp": now.isoformat(),
                "icon": "photo_camera",
                "done": True,
            },
            {
                "step": "detected",
                "title": "AI detected",
                "description": payload.description,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "icon": "smart_toy",
                "done": True,
            },
        ],
    )
    db.add(evt)
    db.commit()
    db.refresh(evt)

    out = OpsEventOut(
        id=evt.id,
        type=evt.type,
        category=evt.category,
        title=evt.title,
        title_mr=evt.title_mr,
        description=evt.description,
        area=evt.area,
        camera_id=evt.camera_id,
        snapshot_url=snap.image_url,
        confidence=evt.confidence,
        bounding_box=evt.bounding_box,
        severity=evt.severity,
        status=evt.status,
        verified_by_operator_id=evt.verified_by_operator_id,
        assigned_team=evt.assigned_team,
        published_to_citizens=evt.published_to_citizens,
        timeline=evt.timeline or [],
        created_at=evt.created_at,
        updated_at=evt.updated_at,
    )
    await ws_manager.broadcast("ops", "new_event", out.model_dump(mode="json"))
    return out


@router.post("/heartbeat")
async def ingest_camera_heartbeat(
    payload: IngestHeartbeatIn,
    _api_key: str = Depends(require_ingest_api_key),
    db: Session = Depends(get_db),
):
    """Record a routine snapshot heartbeat from ai-server when no abnormality was detected."""
    cam = db.get(Camera, payload.camera_id)
    if cam is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Camera {payload.camera_id} not found",
        )
    now = payload.captured_at or datetime.now(timezone.utc)
    cam.last_snapshot_at = now
    cam.status = "online"
    if payload.snapshot_url:
        cam.snapshot_preview_url = payload.snapshot_url
    db.commit()
    return {"ok": True, "camera_id": cam.id, "last_snapshot_at": now.isoformat()}
