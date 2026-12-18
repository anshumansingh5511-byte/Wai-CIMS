"""Audit logging helper for operator and admin actions."""

import uuid
from typing import Any
from sqlalchemy.orm import Session

from app.models.entities import AuditLog, User


def record_audit(
    db: Session,
    actor: User | None,
    action: str,
    target_type: str,
    target_id: str,
    details: dict[str, Any] | None = None,
    actor_name_override: str | None = None,
) -> AuditLog:
    """Append an immutable audit log entry inside the current DB transaction."""
    entry = AuditLog(
        id=f"aud-{uuid.uuid4().hex[:12]}",
        actor_id=actor.id if actor else None,
        actor_name=actor_name_override or (actor.name if actor else "System"),
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details or {},
    )
    db.add(entry)
    return entry
