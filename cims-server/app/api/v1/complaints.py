"""Citizen complaint creation & tracking endpoints."""

from datetime import datetime, timezone
from pathlib import Path
import random
import uuid
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import MEDIA_DIR
from app.core.database import get_db
from app.core.deps import require_citizen_or_staff
from app.models.entities import Complaint, User
from app.schemas.schemas import ComplaintOut
from app.services.ws_manager import ws_manager


router = APIRouter(prefix="/complaints", tags=["Complaints"])

DESK_BY_CATEGORY = {
    "Water": "Ward 2 Water Desk",
    "Waste": "Sanitation Supervisor",
    "Traffic": "Traffic Control",
    "Safety": "Public Safety Desk",
    "Infrastructure": "Electrical & Roads Team",
}

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def serialize_complaint(c: Complaint) -> ComplaintOut:
    return ComplaintOut(
        id=c.id,
        citizen_id=c.citizen_id,
        citizen_name=c.citizen.name if c.citizen else None,
        citizen_phone=c.citizen.phone if c.citizen else None,
        category=c.category,
        title=c.title,
        description=c.description,
        location_text=c.location_text,
        photo_url=c.photo_url,
        lat=c.lat,
        lng=c.lng,
        status=c.status,
        assignee_id=c.assignee_id,
        assigned_desk=c.assigned_desk,
        timeline=c.timeline or [],
        responses=c.responses or [],
        created_at=c.created_at,
        updated_at=c.updated_at,
    )


@router.post("", response_model=ComplaintOut, status_code=status.HTTP_201_CREATED)
async def create_complaint(
    request: Request,
    current_user: User = Depends(require_citizen_or_staff),
    db: Session = Depends(get_db),
):
    """Create a new citizen complaint (accepts multipart/form-data with optional photo OR JSON)."""
    content_type = request.headers.get("content-type", "")
    photo_url: str | None = None

    if "multipart/form-data" in content_type:
        form = await request.form()
        category = str(form.get("category") or "").strip()
        description = str(form.get("description") or "").strip()
        location_text = str(form.get("location_text") or "").strip()
        title = str(form.get("title") or "").strip()
        lat_raw = form.get("lat")
        lng_raw = form.get("lng")
        lat = float(lat_raw) if lat_raw not in (None, "") else 17.9518
        lng = float(lng_raw) if lng_raw not in (None, "") else 73.8916

        photo = form.get("photo")
        if isinstance(photo, UploadFile) or (hasattr(photo, "filename") and getattr(photo, "filename", None)):
            suffix = Path(photo.filename).suffix.lower() or ".jpg"
            if suffix not in ALLOWED_IMAGE_EXTS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Unsupported photo file format. Allowed: png, jpg, jpeg, webp.",
                )
            raw_bytes = await photo.read()
            if len(raw_bytes) > 8 * 1024 * 1024:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Photo exceeds 8 MB limit.",
                )
            complaints_dir = MEDIA_DIR / "complaints"
            complaints_dir.mkdir(parents=True, exist_ok=True)
            filename = f"cmp_{uuid.uuid4().hex[:12]}{suffix}"
            (complaints_dir / filename).write_bytes(raw_bytes)
            photo_url = f"/media/complaints/{filename}"
    else:
        body = await request.json()
        category = str(body.get("category") or "").strip()
        description = str(body.get("description") or "").strip()
        location_text = str(body.get("location_text") or "").strip()
        title = str(body.get("title") or "").strip()
        lat = float(body["lat"]) if body.get("lat") is not None else 17.9518
        lng = float(body["lng"]) if body.get("lng") is not None else 73.8916
        photo_url = body.get("photo_url")

    if not category or not description or not location_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="category, location_text, and description are required",
        )

    if not title:
        title = description[:65].rstrip() + ("..." if len(description) > 65 else "")

    now = datetime.now(timezone.utc)
    cid = f"WAI-{now.year}-{random.randint(1100, 9999)}"
    while db.get(Complaint, cid) is not None:
        cid = f"WAI-{now.year}-{random.randint(1100, 9999)}"

    desk = DESK_BY_CATEGORY.get(category, "Municipal Support Desk")
    complaint = Complaint(
        id=cid,
        citizen_id=current_user.id,
        category=category,
        title=title,
        description=description,
        location_text=location_text,
        photo_url=photo_url,
        lat=lat,
        lng=lng,
        status="submitted",
        assigned_desk=desk,
        timeline=[
            {
                "title": "Complaint registered",
                "note": f"Routed to {desk}.",
                "timestamp": now.isoformat(),
                "done": True,
            }
        ],
        responses=[],
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    out = serialize_complaint(complaint)
    await ws_manager.broadcast("ops", "complaint_created", out.model_dump(mode="json"))
    return out


@router.get("/mine", response_model=list[ComplaintOut])
def list_my_complaints(
    current_user: User = Depends(require_citizen_or_staff),
    db: Session = Depends(get_db),
):
    """Return complaints submitted by the currently authenticated user."""
    items = db.scalars(
        select(Complaint)
        .where(Complaint.citizen_id == current_user.id)
        .order_by(desc(Complaint.created_at))
    ).all()
    return [serialize_complaint(c) for c in items]


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: str,
    current_user: User = Depends(require_citizen_or_staff),
    db: Session = Depends(get_db),
):
    """Fetch complaint detail (citizens can only read their own complaints)."""
    c = db.get(Complaint, complaint_id)
    if c is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found",
        )
    if current_user.role == "citizen" and c.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view this complaint",
        )
    return serialize_complaint(c)
