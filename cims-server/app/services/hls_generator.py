"""Generate looping sample HLS (.m3u8 + .ts) streams from camera snapshot images for dev."""

from pathlib import Path
import shutil
import subprocess

from app.core.config import MEDIA_DIR


SCENE_FILES = [
    ("scene_01", "cam_01_bazaar.png"),
    ("scene_02", "cam_04_ghat_waterlogging.png"),
    ("scene_03", "cam_08_siddhanathwadi.png"),
    ("scene_04", "cam_12_bus_stand.png"),
    ("scene_05", "cam_15_krishna_bridge.png"),
    ("scene_06", "cam_19_brahmanshahi.png"),
    ("scene_07", "cam_22_hospital_chowk.png"),
    ("scene_08", "cam_27_ganpati_aali.png"),
    ("scene_09", "cam_31_dhom_waste.png"),
]


def _find_ffmpeg() -> str | None:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def ensure_sample_hls_streams() -> None:
    """Create lightweight looping HLS playlists for the 9 sample scenes if missing."""
    hls_root = MEDIA_DIR / "hls"
    snapshots_dir = MEDIA_DIR / "snapshots"
    hls_root.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = _find_ffmpeg()
    if not ffmpeg_exe:
        return

    for scene_name, png_name in SCENE_FILES:
        scene_dir = hls_root / scene_name
        playlist = scene_dir / "index.m3u8"
        if playlist.exists():
            continue
        src_img = snapshots_dir / png_name
        if not src_img.exists():
            continue
        scene_dir.mkdir(parents=True, exist_ok=True)
        seg_pattern = str(scene_dir / "seg_%03d.ts")
        cmd = [
            ffmpeg_exe,
            "-y",
            "-loop",
            "1",
            "-i",
            str(src_img),
            "-t",
            "6",
            "-vf",
            "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2,format=yuv420p",
            "-r",
            "10",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-tune",
            "stillimage",
            "-g",
            "20",
            "-sc_threshold",
            "0",
            "-f",
            "hls",
            "-hls_time",
            "2",
            "-hls_list_size",
            "0",
            "-hls_playlist_type",
            "vod",
            "-hls_segment_filename",
            seg_pattern,
            str(playlist),
        ]
        try:
            subprocess.run(
                cmd,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
                timeout=30,
            )
        except Exception:
            # Keep non-fatal so server startup never fails if ffmpeg is absent
            continue
