"""Citizen-facing public & privacy-safe endpoints (no raw CCTV stream URLs exposed)."""

from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import AbnormalityEvent, Camera, Complaint, Notification
from app.schemas.schemas import (
    CategoryMetricOut,
    CityHealthOut,
    CityStatusOut,
    MunicipalUpdateOut,
    PublicAlertOut,
    PublicMapZoneOut,
    TrendDayOut,
)


router = APIRouter(prefix="/public", tags=["Citizen Public"])


def _to_public_alert(evt: AbnormalityEvent, cam: Camera | None) -> PublicAlertOut:
    snap_url = (
        evt.snapshot.image_url
        if evt.snapshot is not None
        else (cam.snapshot_preview_url if cam else "/media/snapshots/cam_04_ghat_waterlogging.png")
    )
    return PublicAlertOut(
        id=evt.id,
        type=evt.type,
        category=evt.category,
        title=evt.title,
        title_mr=evt.title_mr,
        description=evt.description,
        area=evt.area,
        camera_code=evt.camera_id,
        snapshot_url=snap_url,
        bounding_box=evt.bounding_box,
        severity=evt.severity,
        status=evt.status,
        verified_by_operator=evt.verified_by_operator_id is not None,
        assigned_team=evt.assigned_team,
        timeline=evt.timeline or [],
        map_x=cam.map_x if cam else 50.0,
        map_y=cam.map_y if cam else 50.0,
        lat=cam.lat if cam else 17.9514,
        lng=cam.lng if cam else 73.8902,
        created_at=evt.created_at,
    )


@router.get("/city-status", response_model=CityStatusOut)
def get_city_status(db: Session = Depends(get_db)):
    """Public city operational overview and municipal advisories."""
    total_cams = db.scalar(select(func.count(Camera.id))) or 0
    online_cams = db.scalar(select(func.count(Camera.id)).where(Camera.status == "online")) or 0
    active_alerts = (
        db.scalar(
            select(func.count(AbnormalityEvent.id)).where(
                AbnormalityEvent.published_to_citizens.is_(True),
                AbnormalityEvent.status != "dismissed",
            )
        )
        or 0
    )
    updates = db.scalars(
        select(Notification)
        .where(Notification.audience.in_(["citizen", "all"]))
        .order_by(desc(Notification.created_at))
        .limit(6)
    ).all()

    status_label = "Operating normally" if online_cams >= max(1, int(total_cams * 0.9)) else "Partial maintenance"
    return CityStatusOut(
        cameras_online=online_cams,
        cameras_total=total_cams,
        status_label=status_label,
        active_alerts_count=active_alerts,
        updates=[MunicipalUpdateOut.model_validate(u) for u in updates],
    )


@router.get("/alerts", response_model=list[PublicAlertOut])
def list_public_alerts(
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """List verified/published public alerts only (privacy-safe, never exposes unverified events)."""
    stmt = (
        select(AbnormalityEvent)
        .where(
            AbnormalityEvent.published_to_citizens.is_(True),
            AbnormalityEvent.status != "dismissed",
        )
        .order_by(desc(AbnormalityEvent.created_at))
    )
    if category and category != "all":
        stmt = stmt.where(AbnormalityEvent.category == category)

    events = db.scalars(stmt).all()
    cam_ids = {e.camera_id for e in events}
    cams = (
        {c.id: c for c in db.scalars(select(Camera).where(Camera.id.in_(cam_ids))).all()}
        if cam_ids
        else {}
    )
    return [_to_public_alert(e, cams.get(e.camera_id)) for e in events]


@router.get("/alerts/{alert_id}", response_model=PublicAlertOut)
def get_public_alert(alert_id: str, db: Session = Depends(get_db)):
    """Get a single published public alert by ID."""
    evt = db.get(AbnormalityEvent, alert_id)
    if evt is None or not evt.published_to_citizens or evt.status == "dismissed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Public alert not found",
        )
    cam = db.get(Camera, evt.camera_id)
    return _to_public_alert(evt, cam)


@router.get("/map", response_model=list[PublicMapZoneOut])
def get_public_map_zones(db: Session = Depends(get_db)):
    """Return camera zones + health status + latest published event summary (never streamUrl)."""
    cameras = db.scalars(select(Camera).order_by(Camera.priority_zone.asc())).all()
    published_events = db.scalars(
        select(AbnormalityEvent)
        .where(
            AbnormalityEvent.published_to_citizens.is_(True),
            AbnormalityEvent.status != "dismissed",
        )
        .order_by(desc(AbnormalityEvent.created_at))
    ).all()

    latest_by_cam: dict[str, AbnormalityEvent] = {}
    for evt in published_events:
        if evt.camera_id not in latest_by_cam:
            latest_by_cam[evt.camera_id] = evt

    zones: list[PublicMapZoneOut] = []
    for cam in cameras:
        evt = latest_by_cam.get(cam.id)
        has_active = evt is not None and evt.status != "resolved"
        summary = f"{evt.title} · {evt.status.replace('_', ' ').title()}" if evt else None
        zones.append(
            PublicMapZoneOut(
                id=cam.id,
                name=cam.name,
                area=cam.area,
                ward=cam.ward,
                status=cam.status,
                lat=cam.lat,
                lng=cam.lng,
                map_x=cam.map_x,
                map_y=cam.map_y,
                last_snapshot_at=cam.last_snapshot_at,
                recent_event_id=evt.id if evt else None,
                recent_event_summary=summary,
                has_active_alert=has_active,
            )
        )
    return zones


@router.get("/health", response_model=CityHealthOut)
def get_city_health(db: Session = Depends(get_db)):
    """Return aggregated public city health metrics and 7-day trend."""
    now = datetime.now(timezone.utc)
    today_cutoff = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_cams = db.scalar(select(func.count(Camera.id))) or 0
    online_cams = db.scalar(select(func.count(Camera.id)).where(Camera.status == "online")) or 0
    maint_cams = max(0, total_cams - online_cams)

    today_events = db.scalars(
        select(AbnormalityEvent).where(
            AbnormalityEvent.created_at >= today_cutoff,
            AbnormalityEvent.status != "dismissed",
        )
    ).all()

    detected_today = len(today_events)
    resolved_today = sum(1 for e in today_events if e.status == "resolved")
    res_rate = int(round((resolved_today / detected_today) * 100)) if detected_today else 100

    # Category counts across today's events (plus citizen complaints if helpful, keeping clean buckets)
    cat_map = {
        "traffic": ("Traffic & Roads", 0),
        "water": ("Water & Drainage", 0),
        "waste": ("Waste Management", 0),
        "infrastructure": ("Street Lights & Infra", 0),
        "safety": ("Public Safety", 0),
    }
    for e in today_events:
        if e.category in cat_map:
            lbl, cnt = cat_map[e.category]
            cat_map[e.category] = (lbl, cnt + 1)

    max_cat = max([cnt for _, cnt in cat_map.values()] + [1])
    categories = [
        CategoryMetricOut(
            category=key,
            label=lbl,
            count=cnt,
            percent=max(12, int(round((cnt / max_cat) * 100))) if cnt > 0 else 0,
        )
        for key, (lbl, cnt) in cat_map.items()
        if cnt > 0 or key in {"traffic", "water", "waste", "infrastructure"}
    ]

    # 7-day trend
    all_recent = db.scalars(
        select(AbnormalityEvent).where(
            AbnormalityEvent.created_at >= today_cutoff - timedelta(days=6),
            AbnormalityEvent.status != "dismissed",
        )
    ).all()
    all_complaints = db.scalars(
        select(Complaint).where(Complaint.created_at >= today_cutoff - timedelta(days=6))
    ).all()

    trend: list[TrendDayOut] = []
    for offset in range(6, -1, -1):
        day_dt = today_cutoff - timedelta(days=offset)
        day_end = day_dt + timedelta(days=1)
        det_cnt = sum(1 for e in all_recent if day_dt <= e.created_at.replace(tzinfo=timezone.utc) < day_end)
        res_cnt = sum(
            1
            for e in all_recent
            if day_dt <= e.created_at.replace(tzinfo=timezone.utc) < day_end and e.status == "resolved"
        )
        comp_det = sum(1 for c in all_complaints if day_dt <= c.created_at.replace(tzinfo=timezone.utc) < day_end)
        comp_res = sum(
            1
            for c in all_complaints
            if day_dt <= c.created_at.replace(tzinfo=timezone.utc) < day_end and c.status == "resolved"
        )
        trend.append(
            TrendDayOut(
                day=day_dt.strftime("%a"),
                detected=det_cnt + comp_det,
                resolved=res_cnt + comp_res,
            )
        )

    return CityHealthOut(
        cameras_online=online_cams,
        cameras_total=total_cams,
        cameras_maintenance=maint_cams,
        detected_today=detected_today,
        events_resolved=resolved_today,
        resolution_rate_percent=res_rate,
        avg_response_minutes=38,
        categories=categories,
        seven_day_trend=trend,
    )
