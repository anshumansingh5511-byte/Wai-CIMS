"""Backend API tests covering auth, RBAC, AI event flow, and complaint flow."""

from io import BytesIO
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

# Ensure cims-server root is importable
SERVER_ROOT = Path(__file__).resolve().parent.parent
if str(SERVER_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVER_ROOT))

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.security import otp_manager
from app.main import create_app
from app.models.entities import AuditLog
from app.seed import seed_database


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_wai_cims.db"
    test_engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    with TestSessionLocal() as db:
        seed_database(db)

    app = create_app()

    def override_get_db():
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    otp_manager.reset()

    with TestClient(app) as tc:
        yield tc, TestSessionLocal

    otp_manager.reset()
    test_engine.dispose()


def _login_citizen(tc: TestClient, phone: str = "+919823041209") -> dict:
    r1 = tc.post("/api/v1/auth/otp/request", json={"phone": phone})
    assert r1.status_code == 200
    r2 = tc.post("/api/v1/auth/otp/verify", json={"phone": phone, "otp": "123456"})
    assert r2.status_code == 200
    return r2.json()


def _login_staff(tc: TestClient, email: str, password: str) -> dict:
    r = tc.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return r.json()


def test_auth_otp_login_refresh_and_rate_limit(client):
    tc, _ = client

    # Valid OTP flow
    tokens = _login_citizen(tc, "+919823041209")
    assert tokens["user"]["role"] == "citizen"
    assert tokens["access_token"]

    # Refresh token flow
    ref = tc.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert ref.status_code == 200
    assert ref.json()["access_token"]

    # Wrong OTP rejected
    bad = tc.post("/api/v1/auth/otp/verify", json={"phone": "+919823041209", "otp": "000000"})
    assert bad.status_code == 401

    # Rate limit after 5 requests in 1 minute
    otp_manager.reset()
    phone = "+919999988888"
    for _ in range(5):
        ok = tc.post("/api/v1/auth/otp/request", json={"phone": phone})
        assert ok.status_code == 200
    blocked = tc.post("/api/v1/auth/otp/request", json={"phone": phone})
    assert blocked.status_code == 429


def test_role_based_access_control(client):
    tc, _ = client
    cit = _login_citizen(tc, "+919823041209")
    cit2 = _login_citizen(tc, "+919823041210")
    op = _login_staff(tc, "suresh.kulkarni@wai.gov.in", "operator123")
    adm = _login_staff(tc, "admin@wai.gov.in", "admin123")

    cit_hdr = {"Authorization": f"Bearer {cit['access_token']}"}
    cit2_hdr = {"Authorization": f"Bearer {cit2['access_token']}"}
    op_hdr = {"Authorization": f"Bearer {op['access_token']}"}
    adm_hdr = {"Authorization": f"Bearer {adm['access_token']}"}

    # Unauthenticated & citizen blocked from all /ops endpoints
    assert tc.get("/api/v1/ops/events").status_code == 401
    assert tc.get("/api/v1/ops/events", headers=cit_hdr).status_code == 403
    assert tc.get("/api/v1/ops/cameras", headers=cit_hdr).status_code == 403
    assert tc.get("/api/v1/ops/cameras/CAM-WAI-01/stream", headers=cit_hdr).status_code == 403
    assert tc.get("/api/v1/ops/complaints", headers=cit_hdr).status_code == 403
    assert tc.put(
        "/api/v1/ops/settings",
        json={"snapshot_interval_seconds": 60, "retention_days": 30},
        headers=cit_hdr,
    ).status_code == 403

    # Operator blocked from admin-only settings mutation and user creation
    assert tc.put(
        "/api/v1/ops/settings",
        json={"snapshot_interval_seconds": 60, "retention_days": 30},
        headers=op_hdr,
    ).status_code == 403
    assert tc.put(
        "/api/v1/ops/settings",
        json={"snapshot_interval_seconds": 60, "retention_days": 30},
        headers=adm_hdr,
    ).status_code == 200

    # Citizens cannot inspect other citizens' complaints
    assert tc.get("/api/v1/complaints/WAI-2026-1084", headers=cit_hdr).status_code == 200
    assert tc.get("/api/v1/complaints/WAI-2026-1084", headers=cit2_hdr).status_code == 403

    # Public map & alerts never leak raw camera stream_url
    pub_map = tc.get("/api/v1/public/map")
    assert pub_map.status_code == 200
    assert len(pub_map.json()) == 100
    assert "stream_url" not in pub_map.json()[0]


def test_ai_ingest_and_operator_publish_event_flow(client):
    tc, SessionLocal = client
    settings = get_settings()
    op = _login_staff(tc, "suresh.kulkarni@wai.gov.in", "operator123")
    op_hdr = {"Authorization": f"Bearer {op['access_token']}"}

    # Missing/invalid API key rejected
    bad_ingest = tc.post(
        "/api/v1/ingest/events",
        json={
            "camera_id": "CAM-WAI-01",
            "snapshot_url": "/media/snapshots/cam_01_bazaar.png",
            "type": "pothole",
            "title": "Test pothole",
            "description": "Test",
            "confidence": 0.9,
            "bounding_box": {"x": 10, "y": 10, "w": 20, "h": 20, "label": "Pothole"},
            "severity": "warning",
        },
        headers={"X-API-Key": "wrong-key"},
    )
    assert bad_ingest.status_code == 401

    # Valid ingest from ai-server
    ingest = tc.post(
        "/api/v1/ingest/events",
        json={
            "camera_id": "CAM-WAI-01",
            "snapshot_url": "/media/snapshots/cam_01_bazaar.png",
            "type": "pothole",
            "title": "Fresh road pothole near Bazaar",
            "description": "Road depression detected",
            "confidence": 0.93,
            "bounding_box": {"x": 30, "y": 50, "w": 25, "h": 20, "label": "Pothole"},
            "severity": "warning",
        },
        headers={"X-API-Key": settings.CIMS_INGEST_API_KEY},
    )
    assert ingest.status_code == 201
    evt_id = ingest.json()["id"]

    # Not yet visible to citizens before operator publish
    pub_before = tc.get(f"/api/v1/public/alerts/{evt_id}")
    assert pub_before.status_code == 404

    # Visible in operator queue
    ops_list = tc.get("/api/v1/ops/events", headers=op_hdr)
    assert ops_list.status_code == 200
    assert any(e["id"] == evt_id for e in ops_list.json())

    # Operator confirms, assigns, and publishes
    assert tc.post(f"/api/v1/ops/events/{evt_id}/confirm", headers=op_hdr).status_code == 200
    assert (
        tc.post(
            f"/api/v1/ops/events/{evt_id}/assign",
            json={"assigned_team": "Public Works Team"},
            headers=op_hdr,
        ).status_code
        == 200
    )
    pub_resp = tc.post(f"/api/v1/ops/events/{evt_id}/publish", headers=op_hdr)
    assert pub_resp.status_code == 200
    assert pub_resp.json()["published_to_citizens"] is True

    # Now visible to citizens
    pub_after = tc.get(f"/api/v1/public/alerts/{evt_id}")
    assert pub_after.status_code == 200
    assert pub_after.json()["verified_by_operator"] is True

    with SessionLocal() as db:
        logs = db.scalars(select(AuditLog).where(AuditLog.target_id == evt_id)).all()
        actions = {l.action for l in logs}
        assert {"EVENT_CONFIRMED", "EVENT_ASSIGNED", "EVENT_PUBLISHED"}.issubset(actions)


def test_citizen_complaint_submission_and_operator_response_flow(client):
    tc, _ = client
    cit = _login_citizen(tc, "+919823041209")
    op = _login_staff(tc, "suresh.kulkarni@wai.gov.in", "operator123")
    cit_hdr = {"Authorization": f"Bearer {cit['access_token']}"}
    op_hdr = {"Authorization": f"Bearer {op['access_token']}"}

    # Citizen submits complaint with photo upload
    fake_png = BytesIO(b"\x89PNG\r\n\x1a\n" + b"0" * 64)
    create_resp = tc.post(
        "/api/v1/complaints",
        data={
            "category": "Water",
            "location_text": "Main Bazaar Road, Wai",
            "description": "Burst pipe flooding footpath near temple",
            "lat": "17.9518",
            "lng": "73.8916",
        },
        files={"photo": ("leak.png", fake_png, "image/png")},
        headers=cit_hdr,
    )
    assert create_resp.status_code == 201
    cmp_data = create_resp.json()
    cmp_id = cmp_data["id"]
    assert cmp_id.startswith("WAI-")
    assert cmp_data["photo_url"].startswith("/media/complaints/")

    # Citizen sees it in /complaints/mine
    mine = tc.get("/api/v1/complaints/mine", headers=cit_hdr)
    assert mine.status_code == 200
    assert any(c["id"] == cmp_id for c in mine.json())

    # Operator responds and updates status
    op_resp = tc.post(
        f"/api/v1/ops/complaints/{cmp_id}/respond",
        json={
            "message": "Valve repair crew dispatched to Main Bazaar.",
            "status": "action_taken",
            "assigned_desk": "Ward 2 Water Desk",
        },
        headers=op_hdr,
    )
    assert op_resp.status_code == 200
    assert op_resp.json()["status"] == "action_taken"

    # Citizen tracks updated timeline & response
    tracked = tc.get(f"/api/v1/complaints/{cmp_id}", headers=cit_hdr)
    assert tracked.status_code == 200
    assert tracked.json()["status"] == "action_taken"
    assert len(tracked.json()["responses"]) == 1
    assert "dispatched" in tracked.json()["responses"][0]["message"]
