"""Pydantic v2 request and response schemas for Wai CIMS."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    role: str
    title: str | None = None
    phone: str | None = None
    email: str | None = None
    preferred_language: str = "en"
    notifications_enabled: bool = True
    is_active: bool = True


class UserUpdateMe(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_language: str | None = Field(default=None, pattern="^(en|mr)$")
    notifications_enabled: bool | None = None


class UserCreateAdmin(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(pattern="^(operator|admin)$")
    title: str | None = Field(default=None, max_length=120)


class UserUpdateAdmin(BaseModel):
    role: str | None = Field(default=None, pattern="^(citizen|operator|admin)$")
    title: str | None = Field(default=None, max_length=120)
    is_active: bool | None = None


class OtpRequestIn(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class OtpRequestOut(BaseModel):
    message: str
    expires_in_seconds: int
    dev_otp_hint: str | None = None


class OtpVerifyIn(BaseModel):
    phone: str = Field(min_length=8, max_length=20)
    otp: str = Field(min_length=4, max_length=10)
    name: str | None = Field(default=None, max_length=120)


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=10)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class MunicipalUpdateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    title_mr: str | None = None
    message: str
    message_mr: str | None = None
    department: str | None = None
    icon: str | None = None
    created_at: datetime


class CityStatusOut(BaseModel):
    cameras_online: int
    cameras_total: int
    status_label: str
    active_alerts_count: int
    updates: list[MunicipalUpdateOut]


class BoundingBoxOut(BaseModel):
    x: float
    y: float
    w: float
    h: float
    label: str


class PublicAlertOut(BaseModel):
    id: str
    type: str
    category: str
    title: str
    title_mr: str | None = None
    description: str
    area: str
    camera_code: str
    snapshot_url: str
    bounding_box: dict[str, Any]
    severity: str
    status: str
    verified_by_operator: bool
    assigned_team: str | None = None
    timeline: list[dict[str, Any]]
    map_x: float
    map_y: float
    lat: float
    lng: float
    created_at: datetime


class PublicMapZoneOut(BaseModel):
    id: str
    name: str
    area: str
    ward: str
    status: str
    lat: float
    lng: float
    map_x: float
    map_y: float
    last_snapshot_at: datetime | None = None
    recent_event_id: str | None = None
    recent_event_summary: str | None = None
    has_active_alert: bool = False


class CategoryMetricOut(BaseModel):
    category: str
    label: str
    count: int
    percent: int


class TrendDayOut(BaseModel):
    day: str
    detected: int
    resolved: int


class CityHealthOut(BaseModel):
    cameras_online: int
    cameras_total: int
    cameras_maintenance: int
    detected_today: int
    events_resolved: int
    resolution_rate_percent: int
    avg_response_minutes: int
    categories: list[CategoryMetricOut]
    seven_day_trend: list[TrendDayOut]


class ComplaintOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    citizen_id: str
    citizen_name: str | None = None
    citizen_phone: str | None = None
    category: str
    title: str
    description: str
    location_text: str
    photo_url: str | None = None
    lat: float | None = None
    lng: float | None = None
    status: str
    assignee_id: str | None = None
    assigned_desk: str | None = None
    timeline: list[dict[str, Any]]
    responses: list[dict[str, Any]]
    created_at: datetime
    updated_at: datetime


class ComplaintUpdateOps(BaseModel):
    status: str | None = Field(default=None, pattern="^(submitted|under_review|action_taken|resolved)$")
    assigned_desk: str | None = Field(default=None, max_length=120)
    assignee_id: str | None = None


class ComplaintRespondOps(BaseModel):
    message: str = Field(min_length=2, max_length=1000)
    status: str | None = Field(default=None, pattern="^(submitted|under_review|action_taken|resolved)$")
    assigned_desk: str | None = Field(default=None, max_length=120)


class OpsEventOut(BaseModel):
    id: str
    type: str
    category: str
    title: str
    title_mr: str | None = None
    description: str
    area: str
    camera_id: str
    snapshot_url: str
    confidence: float
    bounding_box: dict[str, Any]
    severity: str
    status: str
    verified_by_operator_id: str | None = None
    assigned_team: str | None = None
    published_to_citizens: bool
    timeline: list[dict[str, Any]]
    created_at: datetime
    updated_at: datetime


class OpsEventPatch(BaseModel):
    status: str | None = Field(default=None, pattern="^(detected|under_review|confirmed|dismissed|action_taken|resolved)$")
    severity: str | None = Field(default=None, pattern="^(critical|warning|info)$")
    assigned_team: str | None = Field(default=None, max_length=120)


class OpsEventAssignIn(BaseModel):
    assigned_team: str = Field(min_length=2, max_length=120)


class OpsCameraOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    area: str
    ward: str
    lat: float
    lng: float
    map_x: float
    map_y: float
    status: str
    uplink_type: str
    uptime_30d: float
    last_snapshot_at: datetime | None = None
    stream_url: str
    snapshot_preview_url: str
    priority_zone: int


class OpsCameraCreate(BaseModel):
    id: str = Field(min_length=4, max_length=32)
    name: str = Field(min_length=2, max_length=120)
    area: str = Field(min_length=2, max_length=160)
    ward: str = Field(min_length=2, max_length=64)
    lat: float = 17.9514
    lng: float = 73.8902
    map_x: float = 50.0
    map_y: float = 50.0
    status: str = Field(default="online", pattern="^(online|offline|maintenance)$")
    uplink_type: str = Field(default="5G", pattern="^(5G|ILL)$")
    stream_url: str = "/media/hls/scene_01/index.m3u8"
    snapshot_preview_url: str = "/media/snapshots/cam_01_bazaar.png"


class OpsCameraPatch(BaseModel):
    name: str | None = None
    area: str | None = None
    status: str | None = Field(default=None, pattern="^(online|offline|maintenance)$")
    uplink_type: str | None = Field(default=None, pattern="^(5G|ILL)$")
    stream_url: str | None = None


class OpsCameraStreamOut(BaseModel):
    camera_id: str
    name: str
    area: str
    uplink_type: str
    status: str
    stream_url: str
    snapshot_preview_url: str


class HourlyBucketOut(BaseModel):
    label: str
    detected: int
    confirmed: int


class OpsStatsOut(BaseModel):
    cameras_online: int
    cameras_total: int
    offline_summary: str
    abnormalities_today: int
    resolved_today: int
    avg_confidence_percent: int
    pending_review_count: int
    pending_critical_count: int
    pending_warning_count: int
    open_complaints_count: int
    avg_response_minutes: int
    hourly_events: list[HourlyBucketOut]
    recent_events: list[OpsEventOut]


class SettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    snapshot_interval_seconds: int
    retention_days: int
    ai_server_url: str
    camera_protocol: str
    vpn_mode: str
    updated_at: datetime


class SettingUpdateIn(BaseModel):
    snapshot_interval_seconds: int = Field(ge=15, le=3600)
    retention_days: int = Field(ge=7, le=365)
    ai_server_url: str | None = Field(default=None, max_length=255)
    camera_protocol: str | None = Field(default=None, max_length=64)
    vpn_mode: str | None = Field(default=None, max_length=120)


class IngestEventIn(BaseModel):
    camera_id: str
    snapshot_url: str
    captured_at: datetime | None = None
    type: str
    title: str
    title_mr: str | None = None
    description: str
    confidence: float = Field(ge=0.0, le=1.0)
    bounding_box: dict[str, Any]
    severity: str = Field(default="warning", pattern="^(critical|warning|info)$")


class IngestHeartbeatIn(BaseModel):
    camera_id: str
    snapshot_url: str | None = None
    captured_at: datetime | None = None


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    actor_id: str | None
    actor_name: str
    action: str
    target_type: str
    target_id: str
    details: dict[str, Any]
    created_at: datetime
