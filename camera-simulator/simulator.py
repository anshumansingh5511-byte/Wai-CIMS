"""Camera Simulator mimicking 100 Wai CCTV cameras sending snapshots to ai-server."""

import argparse
from datetime import datetime, timezone
import os
from pathlib import Path
import random
import time

import httpx


SAMPLE_FRAMES_DIR = Path(__file__).resolve().parent / "sample_frames"
OFFLINE_CAMERAS = {"CAM-WAI-09", "CAM-WAI-64"}

CAMERA_FRAME_MAP = {
    "CAM-WAI-01": "cam_01_bazaar.png",
    "CAM-WAI-04": "cam_04_ghat_waterlogging.png",
    "CAM-WAI-08": "cam_08_siddhanathwadi.png",
    "CAM-WAI-12": "cam_12_bus_stand.png",
    "CAM-WAI-15": "cam_15_krishna_bridge.png",
    "CAM-WAI-19": "cam_19_brahmanshahi.png",
    "CAM-WAI-22": "cam_22_hospital_chowk.png",
    "CAM-WAI-27": "cam_27_ganpati_aali.png",
    "CAM-WAI-31": "cam_31_dhom_waste.png",
}


def get_frame_for_camera(cam_id: str, frames: list[Path], idx: int) -> Path:
    preferred = CAMERA_FRAME_MAP.get(cam_id)
    if preferred:
        candidate = SAMPLE_FRAMES_DIR / preferred
        if candidate.exists():
            return candidate
    return frames[idx % len(frames)]


def run_cycle(
    ai_server_url: str,
    api_key: str,
    camera_ids: list[str],
    frames: list[Path],
    batch_size: int,
    offset: int,
    force_detect_first: bool = False,
    client: httpx.Client | None = None,
) -> int:
    """Send one batch of snapshots from simulated cameras to ai-server."""
    headers = {"X-API-Key": api_key}
    endpoint = f"{ai_server_url.rstrip('/')}/api/v1/ingest/snapshot"
    sent = 0
    owns_client = client is None
    active_client = client or httpx.Client(timeout=15.0)

    try:
        for i in range(batch_size):
            cam_idx = (offset + i) % len(camera_ids)
            cam_id = camera_ids[cam_idx]
            if cam_id in OFFLINE_CAMERAS:
                continue

            frame_path = get_frame_for_camera(cam_id, frames, cam_idx)
            sample_url = f"/media/snapshots/{frame_path.name}"
            files = {"image": (frame_path.name, frame_path.read_bytes(), "image/png")}
            data = {
                "camera_id": cam_id,
                "captured_at": datetime.now(timezone.utc).isoformat(),
                "sample_url": sample_url,
                "force_detect": "true" if (force_detect_first and sent == 0) else "false",
            }
            try:
                resp = active_client.post(endpoint, data=data, files=files, headers=headers)
                if resp.status_code == 200:
                    payload = resp.json()
                    det_cnt = payload.get("detections_count", 0)
                    print(f"[sim] {cam_id} -> {frame_path.name} (detections={det_cnt})")
                    sent += 1
                else:
                    print(f"[sim] {cam_id} HTTP {resp.status_code}: {resp.text[:120]}")
            except Exception as exc:
                print(f"[sim] {cam_id} error: {exc}")
    finally:
        if owns_client:
            active_client.close()

    return sent


def main() -> None:
    parser = argparse.ArgumentParser(description="Wai CIMS 100-Camera Snapshot Simulator")
    parser.add_argument("--once", action="store_true", help="Run one simulation batch and exit")
    parser.add_argument("--force-detect", action="store_true", help="Force detection on first frame")
    args = parser.parse_args()

    ai_server_url = os.getenv("AI_SERVER_URL", "http://localhost:8001")
    api_key = os.getenv("AI_INGEST_API_KEY", "wai-ai-ingest-key-dev-change-in-prod")
    interval_sec = int(os.getenv("SIMULATOR_INTERVAL_SECONDS", "30"))
    camera_count = int(os.getenv("SIMULATOR_CAMERA_COUNT", "100"))
    batch_size = int(os.getenv("SIMULATOR_BATCH_SIZE", "10"))

    frames = sorted(SAMPLE_FRAMES_DIR.glob("*.png"))
    if not frames:
        raise RuntimeError(f"No sample frames found in {SAMPLE_FRAMES_DIR}")

    camera_ids = [f"CAM-WAI-{i:02d}" for i in range(1, camera_count + 1)]

    # Wait briefly on startup for ai-server readiness in Docker Compose
    if not args.once:
        for _ in range(15):
            try:
                r = httpx.get(f"{ai_server_url.rstrip('/')}/health", timeout=3.0)
                if r.status_code == 200:
                    break
            except Exception:
                pass
            time.sleep(2)

    offset = 0
    with httpx.Client(timeout=15.0) as client:
        while True:
            try:
                run_cycle(
                    ai_server_url=ai_server_url,
                    api_key=api_key,
                    camera_ids=camera_ids,
                    frames=frames,
                    batch_size=batch_size,
                    offset=offset,
                    force_detect_first=args.force_detect or (offset == 0 and random.random() < 0.5),
                    client=client,
                )
            except Exception as exc:
                print(f"[sim] cycle error: {exc}")
            offset = (offset + batch_size) % len(camera_ids)
            if args.once:
                break
            time.sleep(interval_sec)


if __name__ == "__main__":
    main()
