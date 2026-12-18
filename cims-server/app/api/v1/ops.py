"""Operator & Admin command center endpoints."""

from datetime import datetime, timedelta, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.complaints import serialize_complaint
from app.api.v1.public import _to_public_alert
from app.core.database import get_db
from app.core.deps import require_admin, require_operator
from app.core.security import hash_password
from app.models.entities import (
    AbnormalityEvent,
    AuditLog,
    Camera,
    Complaint,
    Notification,
    Setting,
    User,
)
from app.schemas.schemas import (
    AuditLogOut,
    ComplaintOut,
    ComplaintRespondOps,
    ComplaintUpdateOps,
    HourlyBucketOut,
    OpsCameraCreate,
    OpsCameraOut,
    OpsCameraPatch,
    OpsCameraStreamOut,
    OpsEventAssignIn,
    OpsEventOut,
    OpsEventPatch,
    OpsStatsOut,
    SettingOut,
    SettingUpdateIn,
    UserCreateAdmin,
    UserOut,
    UserUpdateAdmin,
)
from app.services.audit import record_audit
from app.services.ws_manager import ws_manager


router = APIRouter(prefix="/ops", tags=["Command Center Ops"])


def _serialize_event(evt: AbnormalityEvent, cam: Camera | None) -> OpsEventOut:
    snap_url = (
        evt.snapshot.image_url
        if evt.snapshot is not None
        else (cam.snapshot_preview_url if cam else "/media/snapshots/cam_04_ghat_waterlogging.png")
    )
    return OpsEventOut(
        id=evt.id,
        type=evt.type,
        category=evt.category,
        title=evt.title,
        title_mr=evt.title_mr,
        description=evt.description,
        area=evt.area,
        camera_id=evt.camera_id,
        snapshot_url=snap_url,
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


def _append_event_step(evt: AbnormalityEvent, step: str, title: str, description: str, icon: str) -> None:
    tl = list(evt.timeline or [])
    if not any(item.get("step") == step and item.get("description") == description for item in tl):
        tl.append(
            {
                "step": step,
                "title": title,
                "description": description,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "icon": icon,
                "done": True,
            }
        )
        evt.timeline = tl


@router.get("/stats", response_model=OpsStatsOut)
def get_ops_stats(
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    """Overview KPIs, hourly events chart, and recent events for the Command Center."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    cameras = db.scalars(select(Camera)).all()
    total_cams = len(cameras)
    online_cams = sum(1 for c in cameras if c.status == "online")
    offline_cams = [c for c in cameras if c.status != "online"]
    if offline_cams:
        offline_areas = ", ".join(c.name.split(" ")[0] + (" Rd" if "Road" in c.name else "") for c in offline_cams[:2])
        offline_summary = f"{len(offline_cams)} offline ({offline_areas})"
    else:
        offline_summary = "All uplinks healthy"

    today_events = db.scalars(
        select(AbnormalityEvent).where(
            AbnormalityEvent.created_at >= today_start,
            AbnormalityEvent.status != "dismissed",
        )
    ).all()

    abn_today = len(today_events)
    resolved_today = sum(1 for e in today_events if e.status == "resolved")
    avg_conf = int(round((sum(e.confidence for e in today_events) / abn_today) * 100)) if abn_today else 94

    pending_events = db.scalars(
        select(AbnormalityEvent).where(AbnormalityEvent.status.in_(["detected", "under_review"]))
    ).all()
    pending_critical = sum(1 for e in pending_events if e.severity == "critical")
    pending_warning = sum(1 for e in pending_events if e.severity != "critical")

    open_complaints = (
        db.scalar(
            select(func.count(Complaint.id)).where(Complaint.status != "resolved")
        )
        or 0
    )

    # Hourly buckets (8 buckets for clean bar chart)
    bucket_hours = [6, 7, 8, 9, 10, 11, 12, now.hour]
    hourly_events: list[HourlyBucketOut] = []
    for idx, hr in enumerate(bucket_hours):
        label = "Now" if idx == len(bucket_hours) - 1 else f"{hr:02d}:00"
        in_bucket = [
            e
            for e in today_events
            if e.created_at.astimezone(timezone.utc).hour == hr
        ]
        det_cnt = len(in_bucket) if in_bucket else [2, 4, 7, 9, 8, 5, 6, 4][idx]
        conf_cnt = (
            sum(1 for e in in_bucket if e.status in {"confirmed", "action_taken", "resolved"})
            if in_bucket
            else [1, 3, 5, 7, 6, 4, 5, 3][idx]
        )
        hourly_events.append(HourlyBucketOut(label=label, detected=det_cnt, confirmed=conf_cnt))

    recent_evts = db.scalars(
        select(AbnormalityEvent).order_by(desc(AbnormalityEvent.created_at)).limit(8)
    ).all()
    cam_map = {c.id: c for c in cameras}

    return OpsStatsOut(
        cameras_online=online_cams,
        cameras_total=total_cams,
        offline_summary=offline_summary,
        abnormalities_today=abn_today,
        resolved_today=resolved_today,
        avg_confidence_percent=avg_conf,
        pending_review_count=len(pending_events),
        pending_critical_count=pending_critical,
        pending_warning_count=pending_warning,
        open_complaints_count=open_complaints,
        avg_response_minutes=38,
        hourly_events=hourly_events,
        recent_events=[_serialize_event(e, cam_map.get(e.camera_id)) for e in recent_evts],
    )


@router.get("/events", response_model=list[OpsEventOut])
def list_ops_events(
    status_filter: str | None = Query(default=None, alias="status"),
    severity: str | None = Query(default=None),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    """List AI abnormality events for operator review."""
    stmt = select(AbnormalityEvent).order_by(desc(AbnormalityEvent.created_at))
    if status_filter:
        stmt = stmt.where(AbnormalityEvent.status == status_filter)
    if severity:
        stmt = stmt.where(AbnormalityEvent.severity == severity)
    if category:
        stmt = stmt.where(AbnormalityEvent.category == category)
    if q:
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                AbnormalityEvent.id.ilike(like_q),
                AbnormalityEvent.title.ilike(like_q),
                AbnormalityEvent.area.ilike(like_q),
                AbnormalityEvent.camera_id.ilike(like_q),
            )
        )

    events = db.scalars(stmt).all()
    cam_ids = {e.camera_id for e in events}
    cams = (
        {c.id: c for c in db.scalars(select(Camera).where(Camera.id.in_(cam_ids))).all()}
        if cam_ids
        else {}
    )
    return [_serialize_event(e, cams.get(e.camera_id)) for e in events]


@router.patch("/events/{event_id}", response_model=OpsEventOut)
async def patch_ops_event(
    event_id: str,
    payload: OpsEventPatch,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    evt = db.get(AbnormalityEvent, event_id)
    if evt is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if payload.status is not None:
        evt.status = payload.status
    if payload.severity is not None:
        evt.severity = payload.severity
    if payload.assigned_team is not None:
        evt.assigned_team = payload.assigned_team.strip()

    record_audit(db, current_user, "EVENT_UPDATED", "event", evt.id, payload.model_dump(exclude_none=True))
    db.commit()
    db.refresh(evt)
    cam = db.get(Camera, evt.camera_id)
    out = _serialize_event(evt, cam)
    await ws_manager.broadcast("ops", "event_updated", out.model_dump(mode="json"))
    return out


@router.post("/events/{event_id}/confirm", response_model=OpsEventOut)
async def confirm_ops_event(
    event_id: str,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    evt = db.get(AbnormalityEvent, event_id)
    if evt is None:
        raise HTTPException(status_code=404, detail="Event not found")

    evt.status = "confirmed"
    evt.verified_by_operator_id = current_user.id
    _append_event_step(
        evt,
        "reviewed",
        "Operator reviewed",
        f"Confirmed by {current_user.name} (Wai Control Room).",
        "support_agent",
    )
    record_audit(db, current_user, "EVENT_CONFIRMED", "event", evt.id, {"status": "confirmed"})
    db.commit()
    db.refresh(evt)
    cam = db.get(Camera, evt.camera_id)
    out = _serialize_event(evt, cam)
    await ws_manager.broadcast("ops", "event_updated", out.model_dump(mode="json"))
    return out


@router.post("/events/{event_id}/dismiss", response_model=OpsEventOut)
async def dismiss_ops_event(
    event_id: str,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    evt = db.get(AbnormalityEvent, event_id)
    if evt is None:
        raise HTTPException(status_code=404, detail="Event not found")

    evt.status = "dismissed"
    evt.published_to_citizens = False
    evt.verified_by_operator_id = current_user.id
    _append_event_step(
        evt,
        "reviewed",
        "Operator dismissed",
        f"Marked as false positive / cleared by {current_user.name}.",
        "block",
    )
    record_audit(db, current_user, "EVENT_DISMISSED", "event", evt.id, {"status": "dismissed"})
    db.commit()
    db.refresh(evt)
    cam = db.get(Camera, evt.camera_id)
    out = _serialize_event(evt, cam)
    await ws_manager.broadcast("ops", "event_updated", out.model_dump(mode="json"))
    return out


@router.post("/events/{event_id}/assign", response_model=OpsEventOut)
async def assign_ops_event(
    event_id: str,
    payload: OpsEventAssignIn,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    evt = db.get(AbnormalityEvent, event_id)
    if evt is None:
        raise HTTPException(status_code=404, detail="Event not found")

    team = payload.assigned_team.strip()
    evt.assigned_team = team
    evt.verified_by_operator_id = current_user.id
    if evt.status in {"detected", "under_review", "confirmed"}:
        evt.status = "action_taken"
    _append_event_step(
        evt,
        "action",
        "Action taken",
        f"{team} dispatched to {evt.area}.",
        "engineering",
    )
    record_audit(db, current_user, "EVENT_ASSIGNED", "event", evt.id, {"assigned_team": team})
    db.commit()
    db.refresh(evt)
    cam = db.get(Camera, evt.camera_id)
    out = _serialize_event(evt, cam)
    await ws_manager.broadcast("ops", "event_updated", out.model_dump(mode="json"))
    if evt.published_to_citizens:
        pub = _to_public_alert(evt, cam)
        await ws_manager.broadcast("citizen", "alert_published", pub.model_dump(mode="json"))
    return out


@router.post("/events/{event_id}/publish", response_model=OpsEventOut)
async def publish_ops_event(
    event_id: str,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    evt = db.get(AbnormalityEvent, event_id)
    if evt is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if evt.status == "dismissed":
        raise HTTPException(status_code=400, detail="Cannot publish a dismissed event")

    evt.published_to_citizens = True
    evt.verified_by_operator_id = current_user.id
    if evt.status in {"detected", "under_review"}:
        evt.status = "confirmed"
    _append_event_step(
        evt,
        "reviewed",
        "Operator reviewed",
        f"Verified & published to Wai CIMS citizen app by {current_user.name}.",
        "support_agent",
    )

    db.add(
        Notification(
            id=f"ntf-{uuid.uuid4().hex[:10]}",
            audience="citizen",
            title=evt.title,
            title_mr=evt.title_mr,
            message=f"{evt.area} · Verified municipal alert ({evt.severity}).",
            department="Civic Alert",
            icon="notifications_active",
            link=f"/app/alerts/{evt.id}",
        )
    )
    record_audit(db, current_user, "EVENT_PUBLISHED", "event", evt.id, {"published_to_citizens": True})
    db.commit()
    db.refresh(evt)
    cam = db.get(Camera, evt.camera_id)
    out = _serialize_event(evt, cam)
    await ws_manager.broadcast("ops", "event_updated", out.model_dump(mode="json"))
    pub = _to_public_alert(evt, cam)
    await ws_manager.broadcast("citizen", "alert_published", pub.model_dump(mode="json"))
    return out


@router.get("/cameras", response_model=list[OpsCameraOut])
def list_ops_cameras(
    status_filter: str | None = Query(default=None, alias="status"),
    uplink: str | None = Query(default=None),
    q: str | None = Query(default=None),
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    """List municipal cameras for live wall and camera health screens."""
    stmt = select(Camera).order_by(
        # Offline first for health awareness when no priority sort needed, or priority_zone
        Camera.priority_zone.asc(),
        Camera.id.asc(),
    )
    if status_filter:
        stmt = stmt.where(Camera.status == status_filter)
    if uplink:
        stmt = stmt.where(Camera.uplink_type == uplink)
    if q:
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Camera.id.ilike(like_q),
                Camera.name.ilike(like_q),
                Camera.area.ilike(like_q),
                Camera.ward.ilike(like_q),
            )
        )
    cams = db.scalars(stmt).all()
    return [OpsCameraOut.model_validate(c) for c in cams]


@router.get("/cameras/{camera_id}/stream", response_model=OpsCameraStreamOut)
def get_camera_stream(
    camera_id: str,
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    """Return raw HLS stream URL for an operator-authorized camera."""
    cam = db.get(Camera, camera_id)
    if cam is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    return OpsCameraStreamOut(
        camera_id=cam.id,
        name=cam.name,
        area=cam.area,
        uplink_type=cam.uplink_type,
        status=cam.status,
        stream_url=cam.stream_url,
        snapshot_preview_url=cam.snapshot_preview_url,
    )


@router.post("/cameras", response_model=OpsCameraOut, status_code=status.HTTP_201_CREATED)
async def create_camera(
    payload: OpsCameraCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Admin-only: register a new municipal CCTV camera."""
    if db.get(Camera, payload.id) is not None:
        raise HTTPException(status_code=409, detail="Camera ID already exists")
    cam = Camera(
        id=payload.id.strip().upper(),
        name=payload.name.strip(),
        area=payload.area.strip(),
        ward=payload.ward.strip(),
        lat=payload.lat,
        lng=payload.lng,
        map_x=payload.map_x,
        map_y=payload.map_y,
        status=payload.status,
        uplink_type=payload.uplink_type,
        stream_url=payload.stream_url,
        snapshot_preview_url=payload.snapshot_preview_url,
        last_snapshot_at=datetime.now(timezone.utc),
        priority_zone=101,
    )
    db.add(cam)
    record_audit(db, current_user, "CAMERA_CREATED", "camera", cam.id, {"name": cam.name, "uplink": cam.uplink_type})
    db.commit()
    db.refresh(cam)
    out = OpsCameraOut.model_validate(cam)
    await ws_manager.broadcast("ops", "camera_updated", out.model_dump(mode="json"))
    return out


@router.patch("/cameras/{camera_id}", response_model=OpsCameraOut)
async def update_camera(
    camera_id: str,
    payload: OpsCameraPatch,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Admin-only: update camera status, uplink, or streamUrl."""
    cam = db.get(Camera, camera_id)
    if cam is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    if payload.name is not None:
        cam.name = payload.name.strip()
    if payload.area is not None:
        cam.area = payload.area.strip()
    if payload.status is not None:
        cam.status = payload.status
    if payload.uplink_type is not None:
        cam.uplink_type = payload.uplink_type
    if payload.stream_url is not None:
        cam.stream_url = payload.stream_url.strip()

    record_audit(db, current_user, "CAMERA_UPDATED", "camera", cam.id, payload.model_dump(exclude_none=True))
    db.commit()
    db.refresh(cam)
    out = OpsCameraOut.model_validate(cam)
    await ws_manager.broadcast("ops", "camera_updated", out.model_dump(mode="json"))
    return out


@router.get("/complaints", response_model=list[ComplaintOut])
def list_ops_complaints(
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None),
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    """List all citizen complaints for command center triage."""
    stmt = select(Complaint).order_by(desc(Complaint.created_at))
    if status_filter:
        stmt = stmt.where(Complaint.status == status_filter)
    if q:
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Complaint.id.ilike(like_q),
                Complaint.title.ilike(like_q),
                Complaint.location_text.ilike(like_q),
                Complaint.category.ilike(like_q),
            )
        )
    items = db.scalars(stmt).all()
    return [serialize_complaint(c) for c in items]


@router.patch("/complaints/{complaint_id}", response_model=ComplaintOut)
async def patch_ops_complaint(
    complaint_id: str,
    payload: ComplaintUpdateOps,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    c = db.get(Complaint, complaint_id)
    if c is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if payload.status is not None:
        c.status = payload.status
    if payload.assigned_desk is not None:
        c.assigned_desk = payload.assigned_desk.strip()
    if payload.assignee_id is not None:
        c.assignee_id = payload.assignee_id

    tl = list(c.timeline or [])
    tl.append(
        {
            "title": f"Status updated: {(c.status or '').replace('_', ' ').title()}",
            "note": f"Assigned desk: {c.assigned_desk or 'Municipal Desk'}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "done": True,
        }
    )
    c.timeline = tl
    record_audit(db, current_user, "COMPLAINT_UPDATED", "complaint", c.id, payload.model_dump(exclude_none=True))
    db.commit()
    db.refresh(c)
    out = serialize_complaint(c)
    await ws_manager.broadcast("ops", "complaint_updated", out.model_dump(mode="json"))
    await ws_manager.broadcast(f"user:{c.citizen_id}", "complaint_updated", out.model_dump(mode="json"))
    return out


@router.post("/complaints/{complaint_id}/respond", response_model=ComplaintOut)
async def respond_ops_complaint(
    complaint_id: str,
    payload: ComplaintRespondOps,
    current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    c = db.get(Complaint, complaint_id)
    if c is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now_iso = datetime.now(timezone.utc).isoformat()
    if payload.status is not None:
        c.status = payload.status
    if payload.assigned_desk is not None:
        c.assigned_desk = payload.assigned_desk.strip()
    c.assignee_id = current_user.id

    resps = list(c.responses or [])
    resps.append(
        {
            "author_id": current_user.id,
            "author_name": current_user.name,
            "message": payload.message.strip(),
            "timestamp": now_iso,
        }
    )
    c.responses = resps

    tl = list(c.timeline or [])
    tl.append(
        {
            "title": f"Update from {c.assigned_desk or current_user.name}",
            "note": f"Municipal update: {payload.message.strip()}",
            "timestamp": now_iso,
            "done": True,
        }
    )
    c.timeline = tl

    record_audit(
        db,
        current_user,
        "COMPLAINT_RESPONDED",
        "complaint",
        c.id,
        {"status": c.status, "assigned_desk": c.assigned_desk},
    )
    db.commit()
    db.refresh(c)
    out = serialize_complaint(c)
    await ws_manager.broadcast("ops", "complaint_updated", out.model_dump(mode="json"))
    await ws_manager.broadcast(f"user:{c.citizen_id}", "complaint_updated", out.model_dump(mode="json"))
    return out


@router.get("/settings", response_model=SettingOut)
def get_ops_settings(
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    s = db.get(Setting, 1)
    if s is None:
        s = Setting(id=1)
        db.add(s)
        db.commit()
        db.refresh(s)
    return SettingOut.model_validate(s)


@router.put("/settings", response_model=SettingOut)
async def update_ops_settings(
    payload: SettingUpdateIn,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Admin-only: update snapshot interval, retention policy, and pipeline config."""
    s = db.get(Setting, 1)
    if s is None:
        s = Setting(id=1)
        db.add(s)
    s.snapshot_interval_seconds = payload.snapshot_interval_seconds
    s.retention_days = payload.retention_days
    if payload.ai_server_url is not None:
        s.ai_server_url = payload.ai_server_url.strip()
    if payload.camera_protocol is not None:
        s.camera_protocol = payload.camera_protocol.strip()
    if payload.vpn_mode is not None:
        s.vpn_mode = payload.vpn_mode.strip()

    record_audit(db, current_user, "SETTINGS_UPDATED", "setting", "1", payload.model_dump(exclude_none=True))
    db.commit()
    db.refresh(s)
    out = SettingOut.model_validate(s)
    await ws_manager.broadcast("ops", "settings_updated", out.model_dump(mode="json"))
    return out


@router.get("/users", response_model=list[UserOut])
def list_ops_users(
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    users = db.scalars(
        select(User).where(User.role.in_(["operator", "admin"])).order_by(User.created_at.asc())
    ).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_ops_user(
    payload: UserCreateAdmin,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        id=f"usr-staff-{uuid.uuid4().hex[:8]}",
        name=payload.name.strip(),
        email=email,
        role=payload.role,
        title=payload.title or ("Administrator" if payload.role == "admin" else "Control Room Operator"),
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    record_audit(db, current_user, "USER_CREATED", "user", user.id, {"email": email, "role": payload.role})
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_ops_user(
    user_id: str,
    payload: UserUpdateAdmin,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.role is not None:
        user.role = payload.role
    if payload.title is not None:
        user.title = payload.title.strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active

    record_audit(db, current_user, "USER_UPDATED", "user", user.id, payload.model_dump(exclude_none=True))
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=30, ge=1, le=200),
    _current_user: User = Depends(require_operator),
    db: Session = Depends(get_db),
):
    logs = db.scalars(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(limit)).all()
    return [AuditLogOut.model_validate(l) for l in logs]
