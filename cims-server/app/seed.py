"""Idempotent database seeder for Wai CIMS."""

from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.entities import (
    AbnormalityEvent,
    AuditLog,
    Camera,
    Complaint,
    Notification,
    Setting,
    Snapshot,
    User,
)
from app.services.hls_generator import ensure_sample_hls_streams


# Priority & named Wai neighborhoods with authentic locations & map coordinates
PRIORITY_CAMERAS = [
    ("CAM-WAI-01", "Main Bazaar Road", "Central Market Crossing", "Ward 1", 17.9518, 73.8916, 64.0, 34.0, "online", "ILL", 99.9, "cam_01_bazaar.png", "scene_01", 1),
    ("CAM-WAI-04", "Krishna Ghat", "Maha Ganpati Steps", "Ward 4", 17.9498, 73.8924, 38.0, 52.0, "online", "ILL", 99.7, "cam_04_ghat_waterlogging.png", "scene_02", 2),
    ("CAM-WAI-08", "Siddhanathwadi", "East Junction", "Ward 6", 17.9532, 73.8961, 76.0, 44.0, "online", "5G", 99.1, "cam_08_siddhanathwadi.png", "scene_03", 3),
    ("CAM-WAI-12", "Wai Bus Stand", "Dhom Road Entry", "Ward 5", 17.9545, 73.8884, 32.0, 36.0, "online", "ILL", 99.4, "cam_12_bus_stand.png", "scene_04", 4),
    ("CAM-WAI-15", "Krishna Bridge", "North Approach", "Ward 3", 17.9506, 73.8935, 51.0, 46.0, "online", "ILL", 99.8, "cam_15_krishna_bridge.png", "scene_05", 5),
    ("CAM-WAI-19", "Brahmanshahi", "Heritage Ward 3", "Ward 3", 17.9489, 73.8908, 44.0, 62.0, "online", "5G", 98.9, "cam_19_brahmanshahi.png", "scene_06", 6),
    ("CAM-WAI-22", "Hospital Chowk", "Emergency Gate", "Ward 2", 17.9554, 73.8922, 58.0, 24.0, "online", "ILL", 100.0, "cam_22_hospital_chowk.png", "scene_07", 7),
    ("CAM-WAI-27", "Ganpati Aali", "School Lane", "Ward 2", 17.9501, 73.8895, 48.0, 38.0, "online", "5G", 99.3, "cam_27_ganpati_aali.png", "scene_08", 8),
    ("CAM-WAI-31", "Dhom Road East", "Collection Point 2", "Ward 7", 17.9562, 73.8838, 25.0, 32.0, "online", "5G", 98.7, "cam_31_dhom_waste.png", "scene_09", 9),
    ("CAM-WAI-09", "Dhom Road Bus Stand", "Bay 3 & Depot Gate", "Ward 7", 17.9558, 73.8852, 22.0, 28.0, "offline", "5G", 94.2, "cam_12_bus_stand.png", "scene_04", 10),
    ("CAM-WAI-64", "Songirwadi Bypass", "West Entry Toll Point", "Ward 9", 17.9464, 73.8819, 16.0, 68.0, "offline", "5G", 96.8, "cam_15_krishna_bridge.png", "scene_05", 64),
]

WAI_ZONES = [
    ("Main Bazaar Rd", "Market Ward", "Ward 1", 17.9518, 73.8915, 62.0, 35.0, "cam_01_bazaar.png", "scene_01"),
    ("Krishna Ghat", "Riverfront Zone", "Ward 4", 17.9495, 73.8926, 39.0, 53.0, "cam_04_ghat_waterlogging.png", "scene_02"),
    ("Siddhanathwadi", "East Corridor", "Ward 6", 17.9535, 73.8965, 75.0, 46.0, "cam_08_siddhanathwadi.png", "scene_03"),
    ("ST Bus Stand", "Transit Hub", "Ward 5", 17.9542, 73.8882, 34.0, 37.0, "cam_12_bus_stand.png", "scene_04"),
    ("Krishna Bridge", "River Crossing", "Ward 3", 17.9508, 73.8938, 52.0, 48.0, "cam_15_krishna_bridge.png", "scene_05"),
    ("Brahmanshahi", "Heritage Precinct", "Ward 3", 17.9486, 73.8906, 45.0, 63.0, "cam_19_brahmanshahi.png", "scene_06"),
    ("Civil Hospital Chowk", "Medical Zone", "Ward 2", 17.9551, 73.8920, 59.0, 25.0, "cam_22_hospital_chowk.png", "scene_07"),
    ("Ganpati Aali", "Temple & School Ward", "Ward 2", 17.9500, 73.8894, 49.0, 39.0, "cam_27_ganpati_aali.png", "scene_08"),
    ("Dhom Road", "Collection & West Rd", "Ward 7", 17.9560, 73.8842, 24.0, 30.0, "cam_31_dhom_waste.png", "scene_09"),
    ("Menavali Road", "Ghat Approach", "Ward 8", 17.9578, 73.8795, 18.0, 42.0, "cam_15_krishna_bridge.png", "scene_05"),
    ("Panchgani Ghat Rd", "South Exit", "Ward 10", 17.9438, 73.8870, 35.0, 82.0, "cam_08_siddhanathwadi.png", "scene_03"),
    ("Ravivar Peth", "Old Market Lane", "Ward 1", 17.9522, 73.8944, 69.0, 31.0, "cam_01_bazaar.png", "scene_01"),
    ("Shaniwar Peth", "Residential North", "Ward 5", 17.9548, 73.8902, 46.0, 24.0, "cam_19_brahmanshahi.png", "scene_06"),
    ("Songirwadi", "Bypass Sector", "Ward 9", 17.9462, 73.8825, 20.0, 70.0, "cam_12_bus_stand.png", "scene_04"),
    ("Pasarni Phata", "NH Approach", "Ward 8", 17.9590, 73.8950, 81.0, 22.0, "cam_22_hospital_chowk.png", "scene_07"),
]


def seed_database(db: Session | None = None) -> None:
    """Populate initial Wai CIMS data if the database is empty."""
    Base.metadata.create_all(bind=engine)
    ensure_sample_hls_streams()

    own_session = False
    if db is None:
        db = SessionLocal()
        own_session = True

    try:
        existing_cameras = db.scalar(select(Camera.id).limit(1))
        if existing_cameras is not None:
            return

        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=6, minute=0, second=0, microsecond=0)
        if today_start > now:
            today_start = now - timedelta(hours=3)

        # 1. Users
        users = [
            User(
                id="usr-citizen-1",
                name="Rahul Deshmukh",
                role="citizen",
                title="Citizen",
                phone="+919823041209",
                preferred_language="en",
                notifications_enabled=True,
            ),
            User(
                id="usr-citizen-2",
                name="Sneha Patil",
                role="citizen",
                title="Citizen",
                phone="+919823041210",
                preferred_language="mr",
                notifications_enabled=True,
            ),
            User(
                id="usr-citizen-3",
                name="Vikram Pawar",
                role="citizen",
                title="Citizen",
                phone="+919823041211",
                preferred_language="en",
                notifications_enabled=True,
            ),
            User(
                id="usr-op-1",
                name="Suresh Kulkarni",
                role="operator",
                title="Senior Operator",
                email="suresh.kulkarni@wai.gov.in",
                password_hash=hash_password("operator123"),
                preferred_language="en",
            ),
            User(
                id="usr-op-2",
                name="Prakash Shinde",
                role="operator",
                title="Field Engineer",
                email="prakash.shinde@wai.gov.in",
                password_hash=hash_password("operator123"),
                preferred_language="en",
            ),
            User(
                id="usr-admin-1",
                name="Anjali Joshi",
                role="admin",
                title="Chief Municipal Officer",
                email="admin@wai.gov.in",
                password_hash=hash_password("admin123"),
                preferred_language="en",
            ),
        ]
        db.add_all(users)

        # 2. Settings
        db.add(
            Setting(
                id=1,
                snapshot_interval_seconds=120,
                retention_days=30,
                ai_server_url="http://ai-server:8001",
                camera_protocol="HLS",
                vpn_mode="site-to-site-ipsec",
            )
        )

        # 3. 100 Cameras
        priority_map = {item[0]: item for item in PRIORITY_CAMERAS}
        cameras: list[Camera] = []
        snapshots: list[Snapshot] = []

        for idx in range(1, 101):
            cam_id = f"CAM-WAI-{idx:02d}"
            if cam_id in priority_map:
                _, name, area, ward, lat, lng, map_x, map_y, status, uplink, uptime, img_file, scene, pzone = priority_map[cam_id]
            else:
                zone = WAI_ZONES[(idx - 1) % len(WAI_ZONES)]
                z_name, z_area, ward, base_lat, base_lng, base_x, base_y, img_file, scene = zone
                offset_a = ((idx % 7) - 3) * 0.00055
                offset_b = (((idx // 7) % 5) - 2) * 0.0006
                lat = round(base_lat + offset_a, 5)
                lng = round(base_lng + offset_b, 5)
                map_x = round(min(92.0, max(8.0, base_x + ((idx % 7) - 3) * 2.2)), 1)
                map_y = round(min(90.0, max(10.0, base_y + (((idx // 7) % 5) - 2) * 2.4)), 1)
                name = f"{z_name} Point {idx}"
                area = f"{z_area} · Sector {(idx % 4) + 1}"
                status = "online"
                uplink = "ILL" if idx % 3 == 0 else "5G"
                uptime = round(98.2 + (idx % 18) * 0.1, 1)
                pzone = 100 + idx

            snap_time = now - timedelta(minutes=95 if status == "offline" else (idx % 4) + 1)
            cam = Camera(
                id=cam_id,
                name=name,
                area=area,
                ward=ward,
                lat=lat,
                lng=lng,
                map_x=map_x,
                map_y=map_y,
                status=status,
                uplink_type=uplink,
                uptime_30d=uptime,
                last_snapshot_at=snap_time,
                stream_url=f"/media/hls/{scene}/index.m3u8",
                snapshot_preview_url=f"/media/snapshots/{img_file}",
                priority_zone=pzone,
            )
            cameras.append(cam)
            snapshots.append(
                Snapshot(
                    id=f"SNP-{idx:03d}-LATEST",
                    camera_id=cam_id,
                    image_url=f"/media/snapshots/{img_file}",
                    captured_at=snap_time,
                )
            )

        db.add_all(cameras)
        db.add_all(snapshots)
        db.flush()

        # 4. 30 Abnormality Events (24 today: 5 pending review + 19 handled/resolved; 6 from previous 6 days)
        def mk_timeline(captured: datetime, detected: datetime, reviewed: datetime | None, action: datetime | None, action_note: str | None) -> list[dict]:
            steps = [
                {
                    "step": "captured",
                    "title": "Photo captured",
                    "description": "Scheduled public zone snapshot from municipal camera.",
                    "timestamp": captured.isoformat(),
                    "icon": "photo_camera",
                    "done": True,
                },
                {
                    "step": "detected",
                    "title": "AI detected",
                    "description": "Abnormality flagged by Wai CIMS AI analytics.",
                    "timestamp": detected.isoformat(),
                    "icon": "smart_toy",
                    "done": True,
                },
            ]
            if reviewed:
                steps.append(
                    {
                        "step": "reviewed",
                        "title": "Operator reviewed",
                        "description": "Confirmed by Wai Municipal Control Room (Shift A).",
                        "timestamp": reviewed.isoformat(),
                        "icon": "support_agent",
                        "done": True,
                    }
                )
            if action and action_note:
                steps.append(
                    {
                        "step": "action",
                        "title": "Action taken",
                        "description": action_note,
                        "timestamp": action.isoformat(),
                        "icon": "engineering",
                        "done": True,
                    }
                )
            return steps

        events: list[AbnormalityEvent] = [
            # Top 5 Pending Review (today)
            AbnormalityEvent(
                id="EVT-9042",
                type="waterlogging",
                category="water",
                title="Blocked storm drain & waterlogging",
                title_mr="अवरुद्ध गटार व पाणी साचणे",
                description="Surface water accumulation along roadside storm drain near Krishna Ghat steps.",
                area="Krishna Ghat, Ward 4",
                camera_id="CAM-WAI-04",
                snapshot_id="SNP-004-LATEST",
                confidence=0.94,
                bounding_box={"x": 22, "y": 44, "w": 48, "h": 40, "label": "Blocked drain detected"},
                severity="critical",
                status="detected",
                published_to_citizens=False,
                timeline=mk_timeline(now - timedelta(minutes=12), now - timedelta(minutes=11), None, None, None),
                created_at=now - timedelta(minutes=11),
                updated_at=now - timedelta(minutes=11),
            ),
            AbnormalityEvent(
                id="EVT-9041",
                type="road_blockage",
                category="traffic",
                title="Market hour traffic congestion",
                title_mr="बाजारपेठ रस्ता वाहतूक कोंडी",
                description="Slow moving auto-rickshaw and pedestrian cluster near Central Market Crossing.",
                area="Main Bazaar Road",
                camera_id="CAM-WAI-01",
                snapshot_id="SNP-001-LATEST",
                confidence=0.91,
                bounding_box={"x": 28, "y": 38, "w": 44, "h": 45, "label": "Congestion cluster"},
                severity="warning",
                status="under_review",
                published_to_citizens=True,
                verified_by_operator_id="usr-op-1",
                timeline=mk_timeline(now - timedelta(minutes=34), now - timedelta(minutes=33), now - timedelta(minutes=30), None, None),
                created_at=now - timedelta(minutes=33),
                updated_at=now - timedelta(minutes=30),
            ),
            AbnormalityEvent(
                id="EVT-9040",
                type="garbage_overflow",
                category="waste",
                title="Waste bin overflow at collection point",
                title_mr="कचरा कुंडी ओव्हरफ्लो",
                description="Municipal waste container overflowing onto footpath near Dhom Road Bus Stand.",
                area="Dhom Road, Near Bus Stand",
                camera_id="CAM-WAI-31",
                snapshot_id="SNP-031-LATEST",
                confidence=0.88,
                bounding_box={"x": 36, "y": 36, "w": 30, "h": 48, "label": "Overflowing bin"},
                severity="warning",
                status="detected",
                published_to_citizens=True,
                timeline=mk_timeline(now - timedelta(minutes=52), now - timedelta(minutes=51), None, None, None),
                created_at=now - timedelta(minutes=51),
                updated_at=now - timedelta(minutes=51),
            ),
            AbnormalityEvent(
                id="EVT-9039",
                type="illegal_parking",
                category="traffic",
                title="No-parking zone obstruction near bus bay",
                title_mr="नो-पार्किंग क्षेत्रात वाहन अडथळा",
                description="Three-wheelers obstructing exit lane outside Wai ST Bus Stand.",
                area="Wai ST Bus Stand, Ward 5",
                camera_id="CAM-WAI-12",
                snapshot_id="SNP-012-LATEST",
                confidence=0.86,
                bounding_box={"x": 18, "y": 50, "w": 36, "h": 32, "label": "Illegal parking"},
                severity="warning",
                status="detected",
                published_to_citizens=False,
                timeline=mk_timeline(now - timedelta(hours=1, minutes=15), now - timedelta(hours=1, minutes=14), None, None, None),
                created_at=now - timedelta(hours=1, minutes=14),
                updated_at=now - timedelta(hours=1, minutes=14),
            ),
            AbnormalityEvent(
                id="EVT-9038",
                type="fire_smoke",
                category="safety",
                title="Dry waste smoke plume near bypass",
                title_mr="कचरा धुराचा इशारा",
                description="Smoke detected near open plot adjacent to Hospital Chowk emergency lane.",
                area="Hospital Chowk, Ward 2",
                camera_id="CAM-WAI-22",
                snapshot_id="SNP-022-LATEST",
                confidence=0.89,
                bounding_box={"x": 45, "y": 24, "w": 28, "h": 34, "label": "Smoke detected"},
                severity="critical",
                status="under_review",
                published_to_citizens=False,
                timeline=mk_timeline(now - timedelta(hours=1, minutes=40), now - timedelta(hours=1, minutes=39), None, None, None),
                created_at=now - timedelta(hours=1, minutes=39),
                updated_at=now - timedelta(hours=1, minutes=39),
            ),
        ]

        # Featured Citizen Alert (Action Taken today — published)
        events.append(
            AbnormalityEvent(
                id="EVT-9037",
                type="waterlogging",
                category="water",
                title="Blocked storm drain & waterlogging",
                title_mr="कृष्णा घाट पाणी साचणे व निचरा दुरुस्ती",
                description="Drainage maintenance crew dispatched to clear silt and plastic debris at Maha Ganpati Steps.",
                area="Krishna Ghat, Ward 4",
                camera_id="CAM-WAI-04",
                snapshot_id="SNP-004-LATEST",
                confidence=0.95,
                bounding_box={"x": 22, "y": 44, "w": 48, "h": 40, "label": "Blocked drain detected"},
                severity="critical",
                status="action_taken",
                verified_by_operator_id="usr-op-1",
                assigned_team="Drainage Maintenance Crew",
                published_to_citizens=True,
                timeline=mk_timeline(
                    now - timedelta(minutes=15),
                    now - timedelta(minutes=14),
                    now - timedelta(minutes=10),
                    now - timedelta(minutes=5),
                    "Drainage maintenance crew dispatched to Krishna Ghat.",
                ),
                created_at=now - timedelta(minutes=5),
                updated_at=now - timedelta(minutes=5),
            )
        )

        # 18 more events today (resolved/confirmed/action_taken so total today = 24, resolved = 19 including yesterday's featured resolved card)
        extra_templates = [
            ("pothole", "infrastructure", "Road surface depression patched", "रस्त्यावरील खड्डा दुरुस्त", "Ganpati Aali", "CAM-WAI-27", "SNP-027-LATEST", 0.96, "Street light pole alignment fixed", "Pole tilt > 12 deg"),
            ("crowd_gathering", "safety", "Morning pilgrim queue managed", "सकाळची गर्दी व्यवस्थापन", "Krishna Ghat, Ward 4", "CAM-WAI-04", "SNP-004-LATEST", 0.87, "Morning pilgrim queue dispersed smoothly", "Crowd cluster"),
            ("garbage_overflow", "waste", "Market lane waste cleared", "बाजार गल्ली कचरा उचलला", "Main Bazaar Road", "CAM-WAI-01", "SNP-001-LATEST", 0.92, "Sanitation van cleared collection bin", "Waste pile"),
            ("illegal_parking", "traffic", "Bridge approach cleared", "पुलाजवळील अतिक्रमण हटवले", "Krishna Bridge", "CAM-WAI-15", "SNP-015-LATEST", 0.90, "Traffic warden cleared parked tempos", "Blocked shoulder"),
            ("pothole", "infrastructure", "Culvert slab inspected", "नाली स्लॅब तपासणी", "Brahmanshahi", "CAM-WAI-19", "SNP-019-LATEST", 0.85, "Public works team placed barrier & repaired", "Slab edge crack"),
            ("road_blockage", "traffic", "Vegetable cart lane cleared", "भाजी मार्केट मार्ग मोकळा", "Siddhanathwadi", "CAM-WAI-08", "SNP-008-LATEST", 0.91, "Vendors relocated to designated bay", "Road edge stall"),
        ]

        for i in range(18):
            evt_num = 9036 - i
            tpl = extra_templates[i % len(extra_templates)]
            etype, ecat, etitle, etitle_mr, earea, ecam, esnap, econf, enote, elabel = tpl
            if i == 0:
                etitle = "Street light pole alignment fixed"
                etitle_mr = "पथदिवा खांब सरळ केला"
                earea = "Ganpati Aali"
                ecam = "CAM-WAI-27"
                esnap = "SNP-027-LATEST"
                econf = 0.96
                published = True
                status = "resolved"
                sev = "info"
            else:
                published = False
                status = "resolved"
                sev = "info" if i % 2 == 0 else "warning"

            t_base = now - timedelta(hours=2 + (i // 3), minutes=15 + (i % 4) * 10)
            if t_base < today_start:
                t_base = today_start + timedelta(minutes=10 + i * 5)
            events.append(
                AbnormalityEvent(
                    id=f"EVT-{evt_num}",
                    type=etype,
                    category=ecat,
                    title=etitle,
                    title_mr=etitle_mr,
                    description=f"Municipal control room verified & resolved issue at {earea}.",
                    area=earea,
                    camera_id=ecam,
                    snapshot_id=esnap,
                    confidence=econf,
                    bounding_box={"x": 26, "y": 40, "w": 38, "h": 36, "label": elabel},
                    severity=sev,
                    status=status,
                    verified_by_operator_id="usr-op-1",
                    assigned_team="Wai Municipal Field Team",
                    published_to_citizens=published,
                    timeline=mk_timeline(
                        t_base - timedelta(minutes=10),
                        t_base - timedelta(minutes=9),
                        t_base - timedelta(minutes=5),
                        t_base,
                        enote,
                    ),
                    created_at=t_base - timedelta(minutes=9),
                    updated_at=t_base,
                )
            )

        # 6 historical events across previous 6 days for 7-day trend
        for d in range(1, 7):
            evt_num = 9018 - d
            tpl = extra_templates[d % len(extra_templates)]
            etype, ecat, etitle, etitle_mr, earea, ecam, esnap, econf, enote, elabel = tpl
            t_day = now - timedelta(days=d, hours=2)
            events.append(
                AbnormalityEvent(
                    id=f"EVT-{evt_num}",
                    type=etype,
                    category=ecat,
                    title=etitle,
                    title_mr=etitle_mr,
                    description=f"Routine municipal resolution recorded at {earea}.",
                    area=earea,
                    camera_id=ecam,
                    snapshot_id=esnap,
                    confidence=econf,
                    bounding_box={"x": 24, "y": 38, "w": 40, "h": 38, "label": elabel},
                    severity="info",
                    status="resolved",
                    verified_by_operator_id="usr-op-2",
                    assigned_team="Wai Municipal Field Team",
                    published_to_citizens=False,
                    timeline=mk_timeline(
                        t_day - timedelta(minutes=15),
                        t_day - timedelta(minutes=14),
                        t_day - timedelta(minutes=8),
                        t_day,
                        enote,
                    ),
                    created_at=t_day - timedelta(minutes=14),
                    updated_at=t_day,
                )
            )

        db.add_all(events)

        # 5. 20 Complaints (12 open, 8 resolved; Rahul owns the 3 featured Stitch complaints)
        complaints: list[Complaint] = [
            Complaint(
                id="WAI-2026-1084",
                citizen_id="usr-citizen-1",
                category="Water",
                title="Leaking water pipeline near temple",
                description="Roadside water pipe leaking since morning near Datta Mandir corner on Main Bazaar Road.",
                location_text="Main Bazaar Road, Near Datta Mandir, Wai 412803",
                photo_url=None,
                lat=17.9518,
                lng=73.8916,
                status="action_taken",
                assignee_id="usr-op-1",
                assigned_desk="Ward 2 Water Desk",
                timeline=[
                    {"title": "Complaint registered", "note": "", "timestamp": (now - timedelta(hours=2)).isoformat(), "done": True},
                    {"title": "Assigned to Ward 2 Water Desk", "note": "Municipal update: Repair van dispatched with valve seal kit.", "timestamp": (now - timedelta(hours=1, minutes=45)).isoformat(), "done": True},
                ],
                responses=[
                    {
                        "author_id": "usr-op-1",
                        "author_name": "Suresh Kulkarni",
                        "message": "Repair van dispatched with valve seal kit. Expected completion by 11:30 AM.",
                        "timestamp": (now - timedelta(hours=1, minutes=45)).isoformat(),
                    }
                ],
                created_at=now - timedelta(hours=2),
                updated_at=now - timedelta(hours=1, minutes=45),
            ),
            Complaint(
                id="WAI-2026-1041",
                citizen_id="usr-citizen-1",
                category="Waste",
                title="Irregular garbage pickup at lane 3",
                description="Door-to-door garbage collection van skipped Brahmanshahi Lane 3 for two mornings.",
                location_text="Brahmanshahi, Lane 3, Wai",
                photo_url=None,
                lat=17.9489,
                lng=73.8908,
                status="under_review",
                assignee_id="usr-op-2",
                assigned_desk="Sanitation Supervisor",
                timeline=[
                    {"title": "Complaint registered", "note": "", "timestamp": (now - timedelta(days=1)).isoformat(), "done": True},
                    {"title": "Reviewed by Sanitation Supervisor", "note": "Municipal update: Morning collection van route updated for 7:30 AM.", "timestamp": (now - timedelta(hours=14)).isoformat(), "done": True},
                ],
                responses=[
                    {
                        "author_id": "usr-op-2",
                        "author_name": "Prakash Shinde",
                        "message": "Morning collection van route updated for 7:30 AM.",
                        "timestamp": (now - timedelta(hours=14)).isoformat(),
                    }
                ],
                created_at=now - timedelta(days=1),
                updated_at=now - timedelta(hours=14),
            ),
            Complaint(
                id="WAI-2026-0972",
                citizen_id="usr-citizen-1",
                category="Infrastructure",
                title="Street light flickering near school",
                description="LED fixture flickering at Ganpati Aali school crossing every evening.",
                location_text="Ganpati Aali, Near Municipal School",
                photo_url=None,
                lat=17.9501,
                lng=73.8895,
                status="resolved",
                assignee_id="usr-op-2",
                assigned_desk="Electrical Team",
                timeline=[
                    {"title": "Complaint registered", "note": "", "timestamp": (now - timedelta(days=6)).isoformat(), "done": True},
                    {"title": "LED fixture replaced", "note": "Municipal update: Electrical team tested pole #18 and closed ticket.", "timestamp": (now - timedelta(days=5)).isoformat(), "done": True},
                ],
                responses=[
                    {
                        "author_id": "usr-op-2",
                        "author_name": "Prakash Shinde",
                        "message": "Electrical team tested pole #18 and closed ticket.",
                        "timestamp": (now - timedelta(days=5)).isoformat(),
                    }
                ],
                created_at=now - timedelta(days=6),
                updated_at=now - timedelta(days=5),
            ),
        ]

        complaint_seed_specs = [
            ("Water", "Low pressure on Dhom pipeline", "Dhom Road Sector 2", "under_review", "Ward 2 Water Desk"),
            ("Traffic", "Heavy truck parking near bridge", "Krishna Bridge North", "submitted", "Traffic Control"),
            ("Waste", "Debris pile behind market shed", "Ravivar Peth", "action_taken", "Sanitation Supervisor"),
            ("Safety", "Damaged railing along river steps", "Krishna Ghat Steps", "under_review", "Public Works Dept"),
            ("Infrastructure", "Pothole near bus stand exit", "Wai ST Bus Stand", "action_taken", "Public Works Dept"),
            ("Water", "Drain chamber cover misaligned", "Siddhanathwadi East", "submitted", "Ward 2 Water Desk"),
            ("Waste", "Overflowing dustbin near hospital", "Civil Hospital Chowk", "under_review", "Sanitation Supervisor"),
            ("Traffic", "Signal timer stuck at junction", "Main Bazaar Chowk", "action_taken", "Traffic Control"),
            ("Safety", "Dark stretch near Menavali turn", "Menavali Road", "submitted", "Electrical Team"),
            ("Infrastructure", "Loose paver blocks on footpath", "Brahmanshahi", "under_review", "Public Works Dept"),
            # Remaining 7 resolved (making 12 open + 8 resolved = 20 total)
            ("Water", "Cleared storm drain grating", "Ganpati Aali", "resolved", "Ward 2 Water Desk"),
            ("Waste", "Removed garden waste heap", "Shaniwar Peth", "resolved", "Sanitation Supervisor"),
            ("Traffic", "Relocated roadside barrier", "Songirwadi Bypass", "resolved", "Traffic Control"),
            ("Infrastructure", "Repaired LED floodlight at ghat", "Krishna Ghat", "resolved", "Electrical Team"),
            ("Safety", "Trimmed overhanging tree branch", "Dhom Road", "resolved", "Public Works Dept"),
            ("Water", "Fixed public tap valve", "Wai ST Bus Stand", "resolved", "Ward 2 Water Desk"),
            ("Waste", "Sanitized fish market lane", "Main Bazaar Road", "resolved", "Sanitation Supervisor"),
        ]

        for idx, (cat, title, loc, st, desk) in enumerate(complaint_seed_specs, start=1):
            cid = f"WAI-2026-{1083 - idx}"
            citizen = "usr-citizen-2" if idx % 2 == 1 else "usr-citizen-3"
            created = now - timedelta(hours=3 + idx * 4)
            tl = [
                {"title": "Complaint registered", "note": "", "timestamp": created.isoformat(), "done": True},
            ]
            resps = []
            if st in ("under_review", "action_taken", "resolved"):
                tl.append({"title": f"Assigned to {desk}", "note": "Review initiated by Wai Command Center.", "timestamp": (created + timedelta(minutes=25)).isoformat(), "done": True})
            if st == "resolved":
                tl.append({"title": "Issue resolved", "note": f"{desk} verified completion on site.", "timestamp": (created + timedelta(hours=2)).isoformat(), "done": True})
                resps.append({"author_id": "usr-op-1", "author_name": "Suresh Kulkarni", "message": f"{desk} verified completion on site.", "timestamp": (created + timedelta(hours=2)).isoformat()})

            complaints.append(
                Complaint(
                    id=cid,
                    citizen_id=citizen,
                    category=cat,
                    title=title,
                    description=f"{title} reported by citizen at {loc}, Wai.",
                    location_text=f"{loc}, Wai 412803",
                    lat=17.9510 + (idx % 5) * 0.001,
                    lng=73.8890 + (idx % 4) * 0.001,
                    status=st,
                    assignee_id="usr-op-1" if st != "submitted" else None,
                    assigned_desk=desk,
                    timeline=tl,
                    responses=resps,
                    created_at=created,
                    updated_at=created + timedelta(minutes=30),
                )
            )

        db.add_all(complaints)

        # 6. Municipal Updates / Notifications
        notifications = [
            Notification(
                id="ntf-home-1",
                audience="citizen",
                title="Morning water supply on schedule",
                title_mr="सकाळचा पाणीपुरवठा वेळेवर सुरू",
                message="Dhom pipeline pressure is normal across Ganpati Aali, Brahmanshahi, and Siddhanathwadi wards.",
                message_mr="गणपती आळी, ब्राह्मणशाही आणि सिद्धनाथवाडी प्रभागांत धोम पाइपलाइनचा दाब सामान्य आहे.",
                department="Water Dept",
                icon="water_drop",
                created_at=now - timedelta(minutes=45),
            ),
            Notification(
                id="ntf-home-2",
                audience="citizen",
                title="Main Bazaar Road market hours advisory",
                title_mr="मुख्य बाजार रस्ता बाजारपेठ सूचना",
                message="Heavy vegetable market footfall expected between 10:00 AM and 1:00 PM. Four-wheelers advised to use Songirwadi bypass.",
                message_mr="सकाळी १०:०० ते दुपारी १:०० दरम्यान भाजी मंडईत गर्दी अपेक्षित आहे. चारचाकी वाहनांनी सोनगीरवाडी बायपास वापरावा.",
                department="Traffic & Safety",
                icon="traffic",
                created_at=now - timedelta(hours=1, minutes=30),
            ),
            Notification(
                id="ntf-home-3",
                audience="citizen",
                title="Krishna Ghat cleanliness drive completed",
                title_mr="कृष्णा घाट स्वच्छता मोहीम पूर्ण",
                message="Sanitation team cleared silt and installed two extra waste bins near Maha Ganpati Ghat steps.",
                message_mr="स्वच्छता पथकाने महागणपती घाटाच्या पायऱ्यांजवळ गाळ काढून दोन अतिरिक्त कचरा कुंड्या बसवल्या.",
                department="Sanitation",
                icon="cleaning_services",
                created_at=now - timedelta(days=1),
            ),
        ]
        db.add_all(notifications)

        # 7. Audit Logs
        db.add_all(
            [
                AuditLog(
                    id="aud-seed-1",
                    actor_id="usr-op-1",
                    actor_name="Suresh Kulkarni",
                    action="EVENT_PUBLISHED",
                    target_type="event",
                    target_id="EVT-9037",
                    details={"published_to_citizens": True, "assigned_team": "Drainage Maintenance Crew"},
                    created_at=now - timedelta(hours=1, minutes=55),
                ),
                AuditLog(
                    id="aud-seed-2",
                    actor_id="usr-admin-1",
                    actor_name="Anjali Joshi",
                    action="SETTINGS_UPDATED",
                    target_type="setting",
                    target_id="1",
                    details={"snapshot_interval_seconds": 120, "retention_days": 30},
                    created_at=now - timedelta(days=1),
                ),
            ]
        )

        db.commit()
    finally:
        if own_session:
            db.close()


if __name__ == "__main__":
    seed_database()
    print("Wai CIMS database seeded successfully.")
