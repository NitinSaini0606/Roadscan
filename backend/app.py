import base64
import io
import re
import tempfile
import time
import json
from collections import Counter
from pathlib import Path

from flask import Flask, jsonify, request, send_file
from PIL import Image, ImageDraw
from ultralytics import YOLO

from config import (
    DEFAULT_CONF,
    IOU,
    MAX_IMAGE_UPLOAD_BYTES,
    MAX_VIDEO_DURATION_SECONDS,
    MAX_VIDEO_UPLOAD_BYTES,
    MODEL_PATH,
)
from video_processing import (
    VideoProcessingError,
    VideoUploadTooLarge,
    process_video,
    validate_mp4_container,
    validate_video_upload,
)


MAX_UPLOAD_BYTES = MAX_IMAGE_UPLOAD_BYTES
MAX_IMAGE_SIDE = 1280
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

CANONICAL_LABELS = {
    "D00": "Longitudinal Crack",
    "D10": "Transverse Crack",
    "D20": "Alligator Crack",
    "D40": "Pothole",
}

CLASS_COLORS = {
    "Longitudinal Crack": (59, 130, 246),
    "Transverse Crack": (16, 185, 129),
    "Alligator Crack": (245, 158, 11),
    "Pothole": (239, 68, 68),
}
UNKNOWN_COLOR = (148, 163, 184)


def normalize_class_name(name):
    """Create a stable comparison key for codes and full class names."""
    return re.sub(r"[^a-z0-9]+", " ", str(name).strip().lower()).strip()


CLASS_ALIASES = {
    normalize_class_name(alias): canonical
    for code, canonical in CANONICAL_LABELS.items()
    for alias in (code, canonical)
}


def load_model():
    """Load the trained model once when this Flask module starts."""
    if not MODEL_PATH.is_file():
        raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")
    return YOLO(str(MODEL_PATH))


MODEL = load_model()
MODEL_NAMES = {
    int(class_id): str(class_name)
    for class_id, class_name in (
        MODEL.names.items() if isinstance(MODEL.names, dict) else enumerate(MODEL.names)
    )
}


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = max(MAX_IMAGE_UPLOAD_BYTES, MAX_VIDEO_UPLOAD_BYTES)


@app.before_request
def enforce_image_upload_limit():
    """Preserve the existing image upload limit when the global limit is larger."""
    if request.method == "POST" and request.path == "/predict":
        if request.content_length and request.content_length > MAX_IMAGE_UPLOAD_BYTES:
            return jsonify({"error": "Image upload exceeds the 10 MB maximum size"}), 413
    return None


@app.after_request
def add_cors_headers(response):
    """Allow the local React frontend to call the API from another port."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Expose-Headers"] = (
        "Content-Disposition, X-RoadScan-Video-Stats"
    )
    return response


def get_canonical_label(raw_name):
    """Map known model codes/full names while preserving unknown names."""
    return CLASS_ALIASES.get(normalize_class_name(raw_name), str(raw_name))


def get_upload_extension(filename):
    """Return a validated lowercase extension from an uploaded filename."""
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Only JPG, JPEG, PNG, and WEBP images are supported")
    return extension


def prepare_image(upload):
    """Decode the upload and shrink it while preserving its aspect ratio."""
    get_upload_extension(upload.filename)
    try:
        image = Image.open(upload.stream)
        image.load()
        image = image.convert("RGB")
    except Exception as error:
        raise ValueError("The uploaded file is not a valid image") from error

    if max(image.size) > MAX_IMAGE_SIDE:
        scale = MAX_IMAGE_SIDE / max(image.size)
        resized_size = (round(image.width * scale), round(image.height * scale))
        image = image.resize(resized_size, Image.Resampling.LANCZOS)
    return image


def parse_confidence(value):
    """Validate the optional confidence threshold sent by the client."""
    if value in (None, ""):
        return DEFAULT_CONF
    try:
        confidence = float(value)
    except (TypeError, ValueError) as error:
        raise ValueError("conf must be a number between 0 and 1") from error
    if not 0 <= confidence <= 1:
        raise ValueError("conf must be a number between 0 and 1")
    return confidence


def draw_detection(image, detection):
    """Draw a thin class-colored box and a readable label tag."""
    draw = ImageDraw.Draw(image)
    box = detection["box"]
    color = CLASS_COLORS.get(detection["label"], UNKNOWN_COLOR)
    coordinates = tuple(round(value) for value in box.values())
    draw.rectangle(coordinates, outline=color, width=2)

    tag = f"{detection['label']} {detection['confidence']:.2f}"
    left, top, right, bottom = draw.textbbox((0, 0), tag)
    tag_width = right - left
    tag_height = bottom - top
    tag_left = coordinates[0]
    tag_top = max(0, coordinates[1] - tag_height - 6)
    draw.rectangle(
        (tag_left, tag_top, tag_left + tag_width + 8, tag_top + tag_height + 6),
        fill=color,
    )
    draw.text((tag_left + 4, tag_top + 3), tag, fill=(255, 255, 255))


def encode_jpeg(image):
    """Encode the annotated image as a base64 JPEG string for JSON."""
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=90, optimize=True)
    return base64.b64encode(output.getvalue()).decode("ascii")


def severity_for(labels):
    """Calculate the highest severity represented by detected damage."""
    if "Pothole" in labels:
        return "High"
    if "Alligator Crack" in labels:
        return "Medium"
    if labels:
        return "Low"
    return "None"


@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "model_path": str(MODEL_PATH),
            "model_available": MODEL_PATH.is_file(),
            "model_loaded": MODEL is not None,
            "class_names": MODEL_NAMES,
            "default_conf": DEFAULT_CONF,
            "iou": IOU,
        }
    )


@app.route("/predict", methods=["POST", "OPTIONS"])
def predict():
    """Run YOLO inference and return detections plus an annotated JPEG."""
    if request.method == "OPTIONS":
        return ("", 204)

    if "image" not in request.files:
        return jsonify({"error": "Missing required multipart file field: image"}), 400

    upload = request.files["image"]
    if not upload.filename:
        return jsonify({"error": "The uploaded image filename is empty"}), 400

    try:
        confidence = parse_confidence(request.form.get("conf"))
        image = prepare_image(upload)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    started = time.perf_counter()
    try:
        result = MODEL.predict(source=image, conf=confidence, iou=IOU, verbose=False)[0]
    except Exception:
        app.logger.exception("YOLO inference failed")
        return jsonify({"error": "The image could not be processed by the YOLO model"}), 500

    detections = []
    for box in result.boxes:
        class_id = int(box.cls.item())
        raw_name = MODEL_NAMES.get(class_id, f"Class {class_id}")
        label = get_canonical_label(raw_name)
        x1, y1, x2, y2 = (round(float(value), 2) for value in box.xyxy[0].tolist())
        detections.append(
            {
                "label": label,
                "class": raw_name,
                "confidence": round(float(box.conf.item()), 4),
                "box": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
            }
        )

    for detection in detections:
        draw_detection(image, detection)

    labels = [detection["label"] for detection in detections]
    return jsonify(
        {
            "detections": detections,
            "counts": dict(Counter(labels)),
            "severity": severity_for(labels),
            "annotated_image": encode_jpeg(image),
            "inference_ms": round(
                float(result.speed.get("inference", (time.perf_counter() - started) * 1000)),
                2,
            ),
        }
    )


@app.route("/predict-video", methods=["POST", "OPTIONS"])
def predict_video():
    """Run the existing YOLO model on every frame of an uploaded MP4."""
    if request.method == "OPTIONS":
        return ("", 204)

    if "video" not in request.files:
        return jsonify({"error": "Missing required multipart file field: video"}), 400

    upload = request.files["video"]
    if not upload.filename:
        return jsonify({"error": "The uploaded video filename is empty"}), 400

    try:
        validate_video_upload(upload.filename, upload.mimetype)
        confidence = parse_confidence(request.form.get("conf"))
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    from pathlib import Path

    input_path = None
    output_path = None
    try:
        if request.content_length and request.content_length > MAX_VIDEO_UPLOAD_BYTES:
            raise VideoUploadTooLarge("Video upload exceeds the configured size limit")

        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as input_file:
            input_path = Path(input_file.name)
        upload.save(input_path)
        if input_path.stat().st_size > MAX_VIDEO_UPLOAD_BYTES:
            raise VideoUploadTooLarge("Video upload exceeds the configured size limit")
        validate_mp4_container(input_path)

        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as output_file:
            output_path = Path(output_file.name)
        # OpenCV/FFmpeg must create the output file itself. Keeping the
        # unique temporary pathname but deleting the empty placeholder avoids
        # codec failures on platforms that reject an existing MP4 path.
        output_path.unlink(missing_ok=True)

        metadata = process_video(
            input_path,
            output_path,
            model=MODEL,
            model_names=MODEL_NAMES,
            confidence=confidence,
            iou=IOU,
            get_canonical_label=get_canonical_label,
            class_colors=CLASS_COLORS,
            unknown_color=UNKNOWN_COLOR,
            severity_for=severity_for,
            max_duration_seconds=MAX_VIDEO_DURATION_SECONDS,
        )
    except VideoUploadTooLarge as error:
        app.logger.warning("Video upload rejected: %s", error)
        if output_path and output_path.is_file():
            output_path.unlink(missing_ok=True)
        return jsonify({"error": str(error)}), 413
    except VideoProcessingError as error:
        app.logger.warning("Video processing rejected: %s", error)
        if output_path and output_path.is_file():
            output_path.unlink(missing_ok=True)
        return jsonify({"error": str(error)}), 400
    except Exception:
        app.logger.exception("Video processing failed")
        if output_path and output_path.is_file():
            output_path.unlink(missing_ok=True)
        return jsonify({"error": "The video could not be processed"}), 500
    finally:
        if input_path and input_path.is_file():
            input_path.unlink(missing_ok=True)

    try:
        output_bytes = output_path.read_bytes()
    except OSError:
        app.logger.exception("The annotated video could not be read for response")
        if output_path and output_path.is_file():
            output_path.unlink(missing_ok=True)
        return jsonify({"error": "The annotated video could not be returned"}), 500
    finally:
        if output_path and output_path.is_file():
            output_path.unlink(missing_ok=True)

    response = send_file(
        io.BytesIO(output_bytes),
        mimetype="video/mp4",
        as_attachment=True,
        download_name="roadscan-annotated.mp4",
    )

    response.headers["X-RoadScan-Video-Stats"] = json.dumps(metadata, separators=(",", ":"))
    return response


@app.errorhandler(413)
def request_too_large(error):
    if request.path == "/predict-video":
        return jsonify({"error": "Video upload exceeds the configured size limit"}), 413
    return jsonify({"error": "Image upload exceeds the 10 MB maximum size"}), 413


@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "Endpoint not found"}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
