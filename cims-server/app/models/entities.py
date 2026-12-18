"""SQLAlchemy ORM models for Wai CIMS."""

from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(24), nullable=False, index=True)  # citizen | operator | admin
    title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), unique=True, nullable=True, index=True)
    email: Mapped[str | None] = mapped_column(String(160), unique=True, nullable=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Camera(Base):
    __tablename__ = "cameras"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. CAM-WAI-01
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    area: Mapped[str] = mapped_column(String(160), nullable=False)
    ward: Mapped[str] = mapped_column(String(64), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    map_x: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    map_y: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    status: Mapped[str] = mapped_column(String(24), default="online", nullable=False, index=True)  # online | offline | maintenance
    uplink_type: Mapped[str] = mapped_column(String(16), default="5G", nullable=False)  # 5G | ILL
    uptime_30d: Mapped[float] = mapped_column(Float, default=99.5, nullable=False)
    last_snapshot_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    stream_url: Mapped[str] = mapped_column(String(512), nullable=False)
    snapshot_preview_url: Mapped[str] = mapped_column(String(512), nullable=False)
    priority_zone: Mapped[int] = mapped_column(Integer, default=100, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    snapshots: Mapped[list["Snapshot"]] = relationship(back_populates="camera", cascade="all, delete-orphan")
    events: Mapped[list["AbnormalityEvent"]] = relationship(back_populates="camera")


class Snapshot(Base):
    __tablename__ = "snapshots"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    camera_id: Mapped[str] = mapped_column(String(32), ForeignKey("cameras.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url: Mapped[str] = mapped_column(String(512), nullable=False)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    camera: Mapped["Camera"] = relationship(back_populates="snapshots")


class AbnormalityEvent(Base):
    __tablename__ = "abnormality_events"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. EVT-9042
    type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # water | traffic | waste | safety | infrastructure
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    title_mr: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    area: Mapped[str] = mapped_column(String(160), nullable=False)
    camera_id: Mapped[str] = mapped_column(String(32), ForeignKey("cameras.id", ondelete="CASCADE"), nullable=False, index=True)
    snapshot_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("snapshots.id", ondelete="SET NULL"), nullable=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)  # 0.0 - 1.0
    bounding_box: Mapped[dict] = mapped_column(JSON, nullable=False)  # {x, y, w, h, label}
    severity: Mapped[str] = mapped_column(String(24), default="warning", nullable=False, index=True)  # critical | warning | info
    status: Mapped[str] = mapped_column(String(24), default="detected", nullable=False, index=True)
    verified_by_operator_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    assigned_team: Mapped[str | None] = mapped_column(String(120), nullable=True)
    published_to_citizens: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    timeline: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    camera: Mapped["Camera"] = relationship(back_populates="events")
    snapshot: Mapped["Snapshot | None"] = relationship()
    verified_by: Mapped["User | None"] = relationship()


class Complaint(Base):
    __tablename__ = "complaints"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. WAI-2026-1084
    citizen_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    location_text: Mapped[str] = mapped_column(String(255), nullable=False)
    photo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="submitted", nullable=False, index=True)  # submitted | under_review | action_taken | resolved
    assignee_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    assigned_desk: Mapped[str | None] = mapped_column(String(120), nullable=True)
    timeline: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    responses: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    citizen: Mapped["User"] = relationship(foreign_keys=[citizen_id])
    assignee: Mapped["User | None"] = relationship(foreign_keys=[assignee_id])


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    audience: Mapped[str] = mapped_column(String(24), default="citizen", nullable=False, index=True)  # citizen | operator | all
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    title_mr: Mapped[str | None] = mapped_column(String(200), nullable=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    message_mr: Mapped[str | None] = mapped_column(Text, nullable=True)
    department: Mapped[str | None] = mapped_column(String(80), nullable=True)
    icon: Mapped[str | None] = mapped_column(String(48), nullable=True)
    link: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class Setting(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    snapshot_interval_seconds: Mapped[int] = mapped_column(Integer, default=120, nullable=False)
    retention_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    ai_server_url: Mapped[str] = mapped_column(String(255), default="http://ai-server:8001", nullable=False)
    camera_protocol: Mapped[str] = mapped_column(String(64), default="HLS", nullable=False)
    vpn_mode: Mapped[str] = mapped_column(String(120), default="site-to-site-ipsec", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    actor_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    target_type: Mapped[str] = mapped_column(String(48), nullable=False)
    target_id: Mapped[str] = mapped_column(String(64), nullable=False)
    details: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
