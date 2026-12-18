# Wai CIMS — Civic Issue & CCTV Monitoring System

Complete web platform for the **Wai Municipal Office (वाई नगरपरिषद)**, Satara District, Maharashtra, India.

Built with a warm civic light theme (`#FAF7F2` background, `#1F6F5C` deep teal-green primary, `#E39B2D` saffron accent, `Noto Sans` & `Mukta` typography, `12px` rounded cards) across two role-isolated experiences:
- **Citizen Portal (`/app/*`)** — Mobile-first civic portal with English / मराठी (Marathi) localization, public alerts, issue reporting, complaint tracking, live camera-zone status map, and city health metrics. Citizens never see raw CCTV feeds.
- **Command Center (`/ops/*`)** — Desktop control-room dashboard with 3×3 HLS live camera wall, AI abnormality verification & publishing queue, citizen complaint triage, 100-camera fleet health, and admin settings.

---

## System Architecture

```mermaid
flowchart LR
    CAMS["100 CCTV Cameras across Wai\n(5G / Internet Leased Line)"]

    subgraph LIVE_PATH["(a) Live Video Path"]
        HLS["RTSP -> HLS Gateway\n(Command Center / MediaMTX)"]
        WALL["Wai Command Center\n3x3 Live Wall (hls.js)"]
    end

    subgraph AI_PATH["(b) AI Snapshot & CIMS Cloud Path"]
        AI["ai-server (FastAPI :8001)\nBaseDetector -> MockDetector / YOLODetector"]
        CIMS["cims-server (FastAPI :8000, STPI)\nREST /api/v1 + WebSocket /ws"]
        PG[("PostgreSQL 16\n100 Cameras, Events, Complaints, AuditLog")]
    end

    CIT["Citizen Portal (/app/*)\nHTTPS + WSS (Public Alerts & Complaints Only)"]
    OPS["Operator / Admin Dashboard (/ops/*)\nHTTPS + WSS"]

    CAMS -- "Live video stream" --> HLS --> WALL
    CAMS -- "Periodic snapshots\n(POST /api/v1/ingest/snapshot)" --> AI
    AI -- "Detected abnormalities\n(POST /api/v1/ingest/events)" --> CIMS
    CIMS <--> PG
    CIMS -- "Real-time verified alerts" --> CIT
    CIMS -- "Live detections, complaints, health" --> OPS
```

---

## Project Structure

- `web/` — React 18 + TypeScript + Vite + Tailwind CSS + React Router + TanStack Query + `hls.js`
- `cims-server/` — Python FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL + JWT Auth + WebSockets + seeded Wai dataset
- `ai-server/` — Separate FastAPI inference service with pluggable `BaseDetector` (`MockDetector` & `YOLODetector` adapter)
- `camera-simulator/` — 100-camera periodic snapshot simulator posting sample Wai frames to `ai-server`
- `docker-compose.yml` — One-command deployment for `postgres`, `cims-server`, `ai-server`, `camera-simulator`, and `web`

---

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` (optional for defaults):
   ```bash
   cp .env.example .env
   ```
2. Start all services (PostgreSQL, CIMS server with migrations + seed data, AI server, 100-camera simulator, and Nginx web app):
   ```bash
   docker compose up --build
   ```
3. Open the platform:
   - **Citizen Portal**: `http://localhost:8080/app`
   - **Command Center**: `http://localhost:8080/ops`
   - **OpenAPI Docs**: `http://localhost:8000/api/v1/docs`

---

## Local Development (Without Docker)

1. **Backend (`cims-server`, port `8000`)**:
   ```bash
   cd cims-server
   python -m venv ../.venv
   ../.venv/Scripts/pip install -r requirements.txt
   ../.venv/Scripts/alembic upgrade head
   ../.venv/Scripts/python -m app.seed
   ../.venv/Scripts/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. **AI Server (`ai-server`, port `8001`)**:
   ```bash
   cd ai-server
   ../.venv/Scripts/uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
   ```
3. **Camera Simulator**:
   ```bash
   cd camera-simulator
   ../.venv/Scripts/python simulator.py
   ```
4. **Frontend (`web`, port `5173`)**:
   ```bash
   cd web
   npm install
   npm run dev
   ```

---

## Demo Credentials (Seeded)

| Role | Login Path | Credentials |
| :--- | :--- | :--- |
| **Citizen** | `/app/login` | Mobile `+919823041209` (`Rahul Deshmukh`), Dev OTP: `123456` |
| **Operator** | `/ops/login` | `suresh.kulkarni@wai.gov.in` / `operator123` |
| **Admin** | `/ops/login` | `admin@wai.gov.in` / `admin123` |

---

## API Overview (`/api/v1`)

- **Auth**: `POST /auth/otp/request` (rate-limited), `POST /auth/otp/verify`, `POST /auth/login`, `POST /auth/refresh`, `GET/PATCH /auth/me`
- **Citizen Public & Complaints**: `GET /public/city-status`, `GET /public/alerts`, `GET /public/alerts/{id}`, `GET /public/map`, `GET /public/health`, `POST /complaints`, `GET /complaints/mine`, `GET /complaints/{id}`
- **Command Center (`/ops`, operator/admin)**: `GET /ops/stats`, `GET/PATCH /ops/events`, `POST /ops/events/{id}/confirm|dismiss|assign|publish`, `GET/POST/PATCH /ops/cameras`, `GET /ops/cameras/{id}/stream`, `GET /ops/complaints`, `PATCH /ops/complaints/{id}`, `POST /ops/complaints/{id}/respond`, `GET/PUT /ops/settings`, `GET/POST/PATCH /ops/users`, `GET /ops/audit-logs`
- **Service Ingest (`X-API-Key`)**: `POST /api/v1/ingest/snapshot` (`ai-server`), `POST /api/v1/ingest/events` & `POST /api/v1/ingest/heartbeat` (`cims-server`)
- **WebSocket**: `WS /ws?token=<access_token>` (role-scoped `citizen`, `ops`, and `user:<id>` rooms)

---

## Plugging in Real Cameras (RTSP -> HLS)

1. Point a media bridge (such as **MediaMTX** or **FFmpeg**) at your municipal IP cameras' RTSP URLs over the 5G / ILL uplink:
   ```bash
   ffmpeg -rtsp_transport tcp -i rtsp://user:pass@10.10.x.x:554/stream1 \
     -c:v copy -an -f hls -hls_time 2 -hls_list_size 5 -hls_flags delete_segments \
     /var/media/hls/CAM-WAI-01/index.m3u8
   ```
2. Update the camera's `stream_url` via **Admin API** (`PATCH /api/v1/ops/cameras/{id}`) or the database to point to the live `.m3u8` endpoint. `OpsLiveCamerasPage` renders it via `hls.js` automatically.

---

## Plugging in a Real AI Model (YOLO)

1. Implement or enable `YOLODetector` in `ai-server/app/detectors/yolo_detector.py` (which inherits from `BaseDetector`).
2. Add `ultralytics` to `ai-server/requirements.txt` and mount your trained weights (`.pt` / `.onnx`) covering the 7 civic classes (`garbage_overflow`, `waterlogging`, `road_blockage`, `illegal_parking`, `crowd_gathering`, `fire_smoke`, `pothole`).
3. Set environment variables:
   ```env
   AI_DETECTOR_MODE=yolo
   AI_YOLO_MODEL_PATH=/models/wai-civic-yolov8.pt
   AI_CONFIDENCE_THRESHOLD=0.72
   ```

---

## Open Architecture Decisions (Pending Municipal Sign-Off)

1. **Snapshot Frequency**: Defaulted to `120s` (configurable in `/ops/settings`). High-density market/ghat junctions may use `30s–60s` while perimeter roads use `180s–300s` to balance 5G bandwidth and GPU inference cost.
2. **AI Server Placement**: Designed as an independent `ai-server` HTTP service so it can run either **on-premise at Wai Command Center** (minimizing raw snapshot WAN egress) or **co-located at STPI cloud** alongside `cims-server`.
3. **VPN & Firewall Topology**: Between Wai Municipal Command Center and STPI Cloud (`cims-server`), establish a Site-to-Site IPSec / WireGuard tunnel whitelisting only `POST /api/v1/ingest/events` (API key) and operator TLS sessions.
4. **Camera Protocols**: Assumes H.264 RTSP/ONVIF cameras bridged to low-latency HLS (`.m3u8`) for browser playback without plugins; WebRTC (WHEP via MediaMTX) can be swapped in if sub-second PTZ control is required.
5. **Retention Policy**: Defaulted to `30 days` for routine snapshots in `/ops/settings`; verified incident/complaint evidence snapshots should be pinned to long-term archival object storage (90+ days per Maharashtra municipal audit guidelines).

---

## Running Tests

```bash
# Backend CIMS API tests
cd cims-server && ../.venv/Scripts/pytest -v

# AI Server detector tests
cd ai-server && ../.venv/Scripts/pytest -v

# Frontend component tests
cd web && npm test
```
