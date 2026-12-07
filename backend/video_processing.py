"""OpenCV-based video inference for the already-loaded RoadScan model."""

from pathlib import Path
from collections import Counter
import time

import cv2


ALLOWED_VIDEO_EXTENSIONS = {"mp4"}
ALLOWED_VIDEO_MIMETYPES = {"video/mp4", "application/mp4"}


class VideoProcessingError(ValueError):
    """An input video cannot be decoded or processed safely."""


class VideoUploadTooLarge(VideoProcessingError):
    """An uploaded video exceeds the configured byte limit."""


def validate_video_extension(filename):
    """Validate and return the lowercase video extension."""
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in ALLOWED_VIDEO_EXTENSIONS:
        raise VideoProcessingError("Only MP4 video files are supported")
    return extension


def validate_video_upload(filename, mimetype):
    """Validate the filename and, when supplied, the multipart MIME type."""
    validate_video_extension(filename)
    if mimetype and mimetype.lower() not in ALLOWED_VIDEO_MIMETYPES:
        raise VideoProcessingError("The uploaded video must have MP4 content type")


def validate_mp4_container(input_path):
    """Reject files that only have an MP4 extension but no MP4 ftyp box."""
    try:
        with Path(input_path).open("rb") as video_file:
            header = video_file.read(32)
    except OSError as error:
        raise VideoProcessingError("The uploaded MP4 could not be read") from error
    if len(header) < 12 or header[4:8] != b"ftyp":
        raise VideoProcessingError("The uploaded file is not a valid MP4 video")


def _detection_from_box(box, model_names, get_canonical_label):
    class_id = int(box.cls.item())
    raw_name = model_names.get(class_id, f"Class {class_id}")
    label = get_canonical_label(raw_name)
    x1, y1, x2, y2 = (float(value) for value in box.xyxy[0].tolist())
    return {
        "label": label,
        "class": raw_name,
        "confidence": round(float(box.conf.item()), 4),
        "box": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
    }


def _draw_detection(frame, detection, class_colors, unknown_color):
    box = detection["box"]
    color = class_colors.get(detection["label"], unknown_color)
    x1, y1, x2, y2 = (round(box[key]) for key in ("x1", "y1", "x2", "y2"))

    cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
    tag = f"{detection['label']} {detection['confidence']:.2f}"
    (text_width, text_height), baseline = cv2.getTextSize(
        tag, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1
    )
    tag_top = max(0, y1 - text_height - baseline - 6)
    tag_bottom = tag_top + text_height + baseline + 6
    cv2.rectangle(frame, (x1, tag_top), (x1 + text_width + 8, tag_bottom), color, -1)
    cv2.putText(
        frame,
        tag,
        (x1 + 4, tag_bottom - baseline - 3),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (255, 255, 255),
        1,
        cv2.LINE_AA,
    )


def process_video(
    input_path,
    output_path,
    *,
    model,
    model_names,
    confidence,
    iou,
    get_canonical_label,
    class_colors,
    unknown_color,
    severity_for,
    max_duration_seconds,
):
    """Track road damage in every frame and write an annotated MP4.

    The caller supplies the Flask application's existing model instance. This
    function never loads a checkpoint of its own.
    """
    input_path = Path(input_path)
    output_path = Path(output_path)
    capture = cv2.VideoCapture(str(input_path))
    writer = None
    frames_processed = 0
    total_detections = 0
    class_counts = Counter()
    severity_counts = Counter()
    unique_track_keys = set()
    unique_track_counts = Counter()
    tracked_detections = 0
    tracked_frames = 0
    max_concurrent_tracks = 0
    started = time.perf_counter()

    try:
        # Start a fresh ByteTrack session for each uploaded video so track IDs
        # from an earlier request cannot affect this video's unique counts.
        model.predictor = None
        if not capture.isOpened():
            raise VideoProcessingError("The MP4 video could not be opened")

        width = round(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = round(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = float(capture.get(cv2.CAP_PROP_FPS))
        if width <= 0 or height <= 0:
            raise VideoProcessingError("The video has no valid frame dimensions")
        if fps <= 0:
            fps = 30.0

        frame_count = float(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        if frame_count > 0 and frame_count / fps > max_duration_seconds:
            raise VideoProcessingError(
                f"Video duration exceeds the {max_duration_seconds:g} second maximum"
            )

        writer = cv2.VideoWriter(
            str(output_path),
            cv2.VideoWriter_fourcc(*"mp4v"),
            fps,
            (width, height),
        )
        if not writer.isOpened():
            raise VideoProcessingError("The annotated MP4 video could not be created")

        while True:
            read_success, frame = capture.read()
            if not read_success:
                break
            if frame is None or frame.size == 0:
                raise VideoProcessingError("The video contains an unreadable frame")
            if frames_processed / fps >= max_duration_seconds:
                raise VideoProcessingError(
                    f"Video duration exceeds the {max_duration_seconds:g} second maximum"
                )

            try:
                result = model.track(
                    source=frame,
                    conf=confidence,
                    iou=iou,
                    persist=True,
                    tracker="bytetrack.yaml",
                    verbose=False,
                )[0]
            except Exception as error:
                raise VideoProcessingError(
                    "YOLO/ByteTrack could not process a video frame"
                ) from error

            detections = []
            current_track_keys = set()
            for box in result.boxes:
                detection = _detection_from_box(box, model_names, get_canonical_label)
                detections.append(detection)

                if result.boxes.id is not None:
                    track_id = int(box.id.item())
                    track_key = (detection["label"], track_id)
                    current_track_keys.add(track_key)
                    if track_key not in unique_track_keys:
                        unique_track_keys.add(track_key)
                        unique_track_counts[detection["label"]] += 1

            if current_track_keys:
                tracked_frames += 1
                tracked_detections += len(current_track_keys)
                max_concurrent_tracks = max(
                    max_concurrent_tracks, len(current_track_keys)
                )

            for detection in detections:
                _draw_detection(frame, detection, class_colors, unknown_color)
                class_counts[detection["label"]] += 1
                severity_counts[severity_for([detection["label"]])] += 1

            writer.write(frame)
            frames_processed += 1
            total_detections += len(detections)

        if frames_processed == 0:
            raise VideoProcessingError("The video contains no readable frames")

        writer.release()
        writer = None
        if not output_path.is_file() or output_path.stat().st_size == 0:
            raise VideoProcessingError("The annotated MP4 video was empty")

        return {
            "frames_processed": frames_processed,
            "width": width,
            "height": height,
            "fps": round(fps, 3),
            "detections": total_detections,
            "frame_detections": total_detections,
            "counts": dict(class_counts),
            "severity_counts": dict(severity_counts),
            "severity": severity_for(
                [label for label, count in class_counts.items() for _ in range(count)]
            ),
            "tracking": {
                "tracker": "ByteTrack",
                "unique_objects": len(unique_track_keys),
                "unique_counts": dict(unique_track_counts),
                "tracked_detections": tracked_detections,
                "tracked_frames": tracked_frames,
                "max_concurrent_tracks": max_concurrent_tracks,
            },
            "processing_ms": round((time.perf_counter() - started) * 1000, 2),
        }
    finally:
        capture.release()
        if writer is not None:
            writer.release()
        # Ensure the next request starts with a clean ByteTrack state.
        model.predictor = None
