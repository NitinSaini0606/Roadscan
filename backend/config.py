from pathlib import Path
import os


MODEL_PATH = Path(__file__).resolve().parent / "models" / "best.pt"
DEFAULT_CONF = 0.15
IOU = 0.45


def _env_int(name, default):
    """Read a positive integer setting from the environment."""
    try:
        value = int(os.getenv(name, default))
    except (TypeError, ValueError):
        value = default
    return value if value > 0 else default


def _env_float(name, default):
    """Read a positive floating-point setting from the environment."""
    try:
        value = float(os.getenv(name, default))
    except (TypeError, ValueError):
        value = default
    return value if value > 0 else default


MAX_IMAGE_UPLOAD_BYTES = _env_int("ROADSCAN_MAX_IMAGE_UPLOAD_BYTES", 10 * 1024 * 1024)
MAX_VIDEO_UPLOAD_BYTES = _env_int("ROADSCAN_MAX_VIDEO_UPLOAD_BYTES", 100 * 1024 * 1024)
MAX_VIDEO_DURATION_SECONDS = _env_float("ROADSCAN_MAX_VIDEO_DURATION_SECONDS", 120.0)
