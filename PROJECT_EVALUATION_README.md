# RoadScan Project Evaluation and Viva Guide

This document explains the existing RoadScan implementation and provides questions to prepare for a college project evaluation. It is based on the source code, configuration files, model placement, and frontend/backend data flow in this repository.

Only this new documentation file was added. Existing project files were not modified.

## 1. One-minute project explanation

RoadScan is a React web application with a Python Flask backend for detecting visible road damage. A user uploads either a road image or an MP4 video. The Flask backend loads a trained Ultralytics YOLO checkpoint from `backend/models/best.pt`, runs inference, converts the model output into readable detection data, draws colored bounding boxes, calculates a simple severity level, and sends the result back to the React frontend.

The system detects four road-damage classes:

| Code | Meaning | Display color |
|---|---|---|
| `D00` | Longitudinal Crack | Blue |
| `D10` | Transverse Crack | Green |
| `D20` | Alligator Crack | Amber/orange |
| `D40` | Pothole | Red |

For an image, the response is JSON containing detections, counts, severity, an annotated JPEG encoded as Base64, and inference time. For a video, every readable frame is processed, boxes are drawn into a new MP4, and statistics are returned in the `X-RoadScan-Video-Stats` response header.

## 2. Project architecture

```text
User
  |
  | selects image / camera image / pasted image / MP4 video
  v
React + Vite frontend
  |
  | usePrediction / useVideoPrediction
  | FormData + fetch
  v
Vite development proxy
  |
  | /predict       -> http://127.0.0.1:5000/predict
  | /predict-video -> http://127.0.0.1:5000/predict-video
  | /api           -> http://127.0.0.1:5000/api/...
  v
Flask backend
  |
  | loads once: backend/models/best.pt
  v
Ultralytics YOLO model
  |
  | image: MODEL.predict(...)
  | video: MODEL.track(..., tracker="bytetrack.yaml")
  v
Post-processing
  |
  | class mapping, confidence, box coordinates, colors, severity
  | Pillow for images; OpenCV for video
  v
React results UI
  |
  | annotated image/video, counts, confidence, boxes, severity, download
```

## 3. Important files and responsibilities

### Backend

| File | Responsibility |
|---|---|
| `backend/app.py` | Flask application, model loading, image/video routes, validation, image annotation, JSON responses, CORS, error handling |
| `backend/config.py` | Model path, default confidence, IoU, upload-size and video-duration configuration |
| `backend/video_processing.py` | MP4 validation, frame-by-frame YOLO tracking, ByteTrack statistics, drawing boxes, writing annotated MP4 |
| `backend/models/best.pt` | Trained YOLO checkpoint used during inference |
| `backend/requirements.txt` | Flask, Ultralytics, and headless OpenCV dependencies |

### Frontend

| File | Responsibility |
|---|---|
| `frontend/src/main.jsx` | React DOM entry point |
| `frontend/src/App.jsx` | Renders `HomePage` |
| `frontend/src/pages/HomePage.jsx` | Composes navbar, hero, workspace, explanation, limitations, and footer |
| `frontend/src/components/DetectionWorkspace.jsx` | Image/video tab, file selection, drag-and-drop, camera input, preview, confidence slider, analyse button |
| `frontend/src/hooks/usePrediction.js` | Image file state, validation, preview URL, request status, result and error state |
| `frontend/src/hooks/useVideoPrediction.js` | Video state, validation, preview URL, result blob URL, video statistics and errors |
| `frontend/src/utils/api.js` | Creates `FormData`, calls `/predict` and `/predict-video`, parses responses |
| `frontend/src/components/DetectionResults.jsx` | Displays image summary, counts, severity, inference time, detection list and download link |
| `frontend/src/components/ComparisonViewer.jsx` | Original/annotated image slider and box highlighting |
| `frontend/src/components/VideoDetectionPanel.jsx` | Video preview, annotated result video, video statistics and download |
| `frontend/src/components/Navbar.jsx` | Calls `/api/health` and displays model-ready/offline status |
| `frontend/vite.config.js` | Proxies frontend API paths to Flask during development |
| `frontend/src/index.css` and Tailwind config | Global visual styles and utility styling |

## 4. How the frontend connects to the backend

### Image flow

1. The user selects, drops, pastes, or captures an image.
2. `DetectionWorkspace.jsx` calls `selectFile` from `usePrediction`.
3. `usePrediction.js` checks the extension/MIME type and rejects files larger than 10 MB.
4. `URL.createObjectURL(file)` creates a browser-local preview. This preview is not yet the model result.
5. The confidence slider stores a value from `0.05` to `0.60`; the initial value is `0.15`.
6. Clicking **Analyse image** calls `predictImage(file, confidence)` in `utils/api.js`.
7. `api.js` creates `FormData` fields named `image` and `conf` and sends a `POST` request to `/predict`.
8. Vite forwards `/predict` to Flask at `http://127.0.0.1:5000`.
9. Flask returns JSON. The hook stores it in `result`.
10. `DetectionResults.jsx` converts the returned Base64 string into `data:image/jpeg;base64,...` and displays it.

### Video flow

1. The user switches the workspace to **Video Detection** and selects or drops an MP4.
2. `useVideoPrediction.js` validates MP4 format and the 100 MB client-side limit.
3. A browser object URL displays the original video preview.
4. Clicking **Scan Video** sends `FormData` fields named `video` and `conf` to `/predict-video`.
5. Flask writes the upload to a temporary file, validates the MP4 container, processes frames, and writes an annotated temporary MP4.
6. Flask returns the MP4 as a downloadable response and puts JSON statistics into `X-RoadScan-Video-Stats`.
7. The frontend reads that header, converts the response into a Blob URL, and displays the annotated video.
8. React releases old object URLs with `URL.revokeObjectURL` to reduce browser memory leaks.

### Why the Vite proxy is used

The browser frontend and Flask backend run on different local ports. The Vite proxy lets the frontend call relative paths such as `/predict` while Vite forwards them to Flask. Flask also adds permissive CORS headers, so direct cross-origin local calls are allowed as well.

## 5. How YOLO is connected to the system

The connection is in `backend/app.py`:

```python
from ultralytics import YOLO
MODEL = YOLO(str(MODEL_PATH))
```

`MODEL_PATH` is calculated in `backend/config.py` as the `best.pt` file inside `backend/models`. The model is loaded when Flask imports `app.py`, so the checkpoint is loaded once at server startup. It is not trained, changed, or re-created for every request.

The application gets class names from the loaded model:

```python
MODEL_NAMES = {
    int(class_id): str(class_name)
    for class_id, class_name in (...)
}
```

This means class IDs are interpreted using the model metadata rather than a separate hard-coded prediction array. The application then maps known codes or full class names to canonical display labels using `CLASS_ALIASES`.

### What YOLO does conceptually

YOLO means “You Only Look Once.” It evaluates the image in one neural-network inference pipeline and predicts candidate objects. For each accepted detection, the model supplies:

- a class ID;
- a confidence score;
- four box coordinates;
- model-specific tensors containing the detected boxes and scores.

The application uses the Ultralytics result object. For each `box` in `result.boxes`, it reads:

```python
class_id = int(box.cls.item())
confidence = float(box.conf.item())
x1, y1, x2, y2 = box.xyxy[0].tolist()
```

The application does not implement the neural network itself. Ultralytics and PyTorch perform model loading, preprocessing, neural-network inference, confidence filtering, and normal YOLO post-processing. This repository supplies the trained checkpoint and the application-side integration.

### What the confidence threshold means

The `conf` value is a minimum confidence threshold. A detection below the threshold is filtered out by the YOLO call. A lower threshold can show more possible damage but may include more false positives. A higher threshold shows fewer, more certain detections but may miss subtle damage.

The backend accepts a number from `0` to `1`. The UI presents `0.05` to `0.60`. If the client sends no value, the backend uses `DEFAULT_CONF = 0.15`.

### What IoU means here

`IOU = 0.45` is passed to YOLO. IoU means Intersection over Union: the overlap area between two boxes divided by their combined area. YOLO uses IoU in its overlap filtering/post-processing so duplicate boxes for the same object can be suppressed. It is separate from the confidence score.

## 6. How bounding boxes are created

For each model output, the backend extracts `box.xyxy`, which has this order:

```text
x1 = left edge
y1 = top edge
x2 = right edge
y2 = bottom edge
```

These are pixel coordinates in the prepared image, not percentages. The backend rounds them to two decimal places in the JSON response:

```json
{
  "box": {"x1": 120.25, "y1": 80.50, "x2": 430.75, "y2": 300.00}
}
```

The width is `x2 - x1`; the height is `y2 - y1`. The origin `(0, 0)` is the top-left corner. Increasing `x` moves right and increasing `y` moves down.

Before inference, Pillow converts the upload to RGB. If the longest side exceeds 1280 pixels, the backend resizes the image while preserving aspect ratio. Therefore, returned coordinates refer to the resized inference/annotation image, whose maximum side is at most 1280.

### How the visible label on a box is made

The backend calls `draw_detection(image, detection)`. It selects a class-specific color and draws:

1. a two-pixel rectangle using `(x1, y1, x2, y2)`;
2. a filled label rectangle above the box when there is room;
3. white text in the format:

```text
<canonical label> <confidence rounded to 2 decimals>
```

Examples:

```text
Pothole 0.82
Transverse Crack 0.67
Alligator Crack 0.91
```

The visible text is not the raw class code. The JSON still includes the raw model class in the `class` field, for example `D40`, and the readable mapped name in the `label` field, for example `Pothole`.

### How the annotated image reaches React

After all boxes are drawn, Pillow saves the image as a JPEG with quality 90 in memory. The bytes are Base64 encoded:

```python
base64.b64encode(output.getvalue()).decode("ascii")
```

Flask returns the string as `annotated_image`. React adds the data URL prefix:

```javascript
const annotatedImage = `data:image/jpeg;base64,${result.annotated_image}`;
```

The browser can then render or download the image without a separate image URL or database.

## 7. Backend image endpoint: `POST /predict`

### Request

The request is `multipart/form-data`:

```text
image = uploaded JPG, JPEG, PNG, or WEBP
conf  = optional number from 0 to 1
```

### Processing sequence

1. Handle CORS preflight if the request is `OPTIONS`.
2. Check that the `image` field exists.
3. Check that the filename is present and the extension is allowed.
4. Parse and validate confidence.
5. Decode the image with Pillow.
6. Convert it to RGB.
7. Resize the longest side to 1280 maximum while preserving aspect ratio.
8. Call `MODEL.predict(source=image, conf=confidence, iou=IOU, verbose=False)`.
9. Read every returned box, class, and confidence.
10. Map class names to readable canonical labels.
11. Draw all detections on the prepared image.
12. Count labels and calculate severity.
13. Encode the annotated JPEG as Base64.
14. Return JSON.

### Response fields

```json
{
  "detections": [
    {
      "label": "Pothole",
      "class": "D40",
      "confidence": 0.82,
      "box": {"x1": 120.25, "y1": 80.5, "x2": 430.75, "y2": 300.0}
    }
  ],
  "counts": {"Pothole": 1},
  "severity": "High",
  "annotated_image": "BASE64_JPEG_STRING",
  "inference_ms": 55.7
}
```

`inference_ms` comes from the Ultralytics result speed information when available. The frontend rounds it for display.

### Severity logic

Severity is application business logic, not a class predicted directly by YOLO:

```text
any Pothole       -> High
else any Alligator Crack -> Medium
else any detection -> Low
no detections     -> None
```

If one image contains a pothole and cracks, the final severity is `High` because pothole has the highest priority in this rule.

### Image error handling

- Missing image field: HTTP `400`.
- Empty filename: HTTP `400`.
- Unsupported image extension: HTTP `400`.
- Invalid image bytes: HTTP `400`.
- Invalid confidence: HTTP `400`.
- Image over 10 MB: HTTP `413`.
- YOLO processing failure: HTTP `500`.
- Unknown route: HTTP `404`.

## 8. Backend video endpoint: `POST /predict-video`

Video processing is separate from image processing but uses the same loaded `MODEL` instance.

### Video preparation

- Only MP4 is accepted.
- The default maximum upload size is 100 MB.
- The default maximum duration is 120 seconds.
- The filename extension and supplied MIME type are checked.
- The first bytes are checked for the MP4 `ftyp` container signature.
- The upload is saved to a temporary file.

### Frame processing

`video_processing.py` opens the MP4 with OpenCV. It obtains width, height, FPS, and frame count, creates an MP4 writer, and reads frames in a loop.

Each frame is sent to:

```python
model.track(
    source=frame,
    conf=confidence,
    iou=iou,
    persist=True,
    tracker="bytetrack.yaml",
    verbose=False,
)
```

`persist=True` keeps tracking state across frames. ByteTrack attempts to assign a stable track ID to the same physical road-damage object across consecutive frames. The code counts both:

- frame-level detections: every detection on every frame;
- unique tracked objects: each `(label, track_id)` counted once.

OpenCV draws the box and label directly onto each frame, writes the frame to the output MP4, and releases resources. Temporary input and output files are removed after the response is prepared.

### Video statistics

The response statistics include:

- `frames_processed`;
- video width, height, and FPS;
- total/frame detections;
- per-class frame counts;
- severity distribution;
- overall severity;
- processing time;
- ByteTrack tracker name;
- unique object count;
- unique counts by class;
- tracked detections, tracked frames, and maximum concurrent tracks.

The frontend reads the `X-RoadScan-Video-Stats` header and displays these values beside the returned playable MP4.

## 9. Health check and startup

`GET /api/health` returns model readiness information:

- backend status;
- model path;
- whether the file exists;
- whether the model is loaded;
- model class names;
- default confidence;
- IoU value.

`Navbar.jsx` calls this route when the page loads. It shows **Model ready** when `model_loaded` is true, **Backend offline** when the request fails, and **Checking model** while waiting.

The backend starts on `0.0.0.0:5000` when running `python app.py`. The frontend is started with Vite and uses the proxy in `frontend/vite.config.js`.

## 10. What is and is not included in this repository

Verified as present:

- inference-time Flask API;
- React/Vite interface;
- image and video upload paths;
- local YOLO checkpoint;
- four class mappings;
- image annotation and video annotation;
- validation and error handling;
- ByteTrack video statistics;
- sample road images and an annotated video at the outer project level.

Not available in the source repository, so do not claim exact values during evaluation unless you have them from the original training record:

- original training dataset size;
- train/validation/test split;
- number of epochs;
- optimizer and learning rate;
- augmentation settings;
- mAP, precision, recall, or F1 score;
- confusion matrix;
- GPU used during training;
- exact date/version of the original model training run.

The application performs inference. It does not train the YOLO model.

## 11. Frontend viva questions and answers to prepare

### Basic frontend questions

**Q: Why did you use React?**  
A: React divides the UI into reusable components and makes state changes such as selected files, loading, errors, results, confidence, and video statistics easy to manage.

**Q: What is the role of `App.jsx`?**  
A: It is the application shell and renders `HomePage`. The page composes the main visual sections and detection workspace.

**Q: Why are hooks used?**  
A: `usePrediction` and `useVideoPrediction` keep networking and request state out of the visual components. They manage file state, preview URLs, loading, success, errors, confidence, and results.

**Q: How does the frontend preview an image before analysis?**  
A: It creates a temporary browser object URL using `URL.createObjectURL(file)`. This is only a local preview; the backend has not processed the image yet.

**Q: Why is `URL.revokeObjectURL` used?**  
A: Object URLs consume browser resources. They are revoked when files/results are replaced or components are cleaned up.

**Q: How is drag-and-drop implemented?**  
A: The drop area prevents the browser's default drop behavior, reads `event.dataTransfer.files[0]`, and sends that file to the same `selectFile` validation function used by the file input.

**Q: How does clipboard paste work?**  
A: A global paste listener searches clipboard items for an image MIME type, converts the item to a file, names it `pasted-road-image.png`, and passes it to `selectFile`.

**Q: How does mobile camera input work?**  
A: A hidden input uses `accept="image/*"` and `capture="environment"`, allowing compatible mobile browsers to open the rear camera.

**Q: Why is `FormData` used?**  
A: It is the browser standard for sending binary files as `multipart/form-data`. The backend reads the uploaded file through Flask's `request.files`.

**Q: What does the confidence slider change?**  
A: It changes the `conf` form field sent to YOLO. It does not retrain or alter model weights.

**Q: How are loading and errors shown?**  
A: The hook changes status to `loading`, the workspace shows a scanning overlay or video progress state, and failed requests set an error string that is rendered with an alert role.

**Q: How does the comparison viewer work?**  
A: The original image is the base layer. The annotated image is absolutely positioned above it and clipped with CSS `clip-path`. A range slider changes the clipping percentage.

**Q: How are boxes highlighted in the frontend?**  
A: The backend returns pixel coordinates. `ComparisonViewer` converts them to percentages using the annotated image's natural width and height, then renders positioned HTML rectangles. Hovering, focusing, or selecting a detection sets the active index and changes its border/shadow.

**Q: Why does the frontend add `data:image/jpeg;base64,`?**  
A: The backend returns only Base64 text in JSON. The data URL prefix tells the browser that the decoded bytes are a JPEG image.

**Q: How does the frontend download the result?**  
A: It uses an anchor with `href` pointing to the image data URL or video Blob URL and a `download` filename.

**Q: What styling tools are used?**  
A: Tailwind CSS supplies utility classes, PostCSS processes CSS, Framer Motion supplies animations, and Lucide React supplies icons.

### Frontend problem questions

**Q: What happens if the backend is not running?**  
A: `fetch` fails, `api.js` converts that into a readable “backend is unavailable” error, and the navbar health check shows **Backend offline**.

**Q: What happens if the response is not valid JSON?**  
A: The image API falls back to an empty payload and displays a generic processing error if the HTTP response is unsuccessful. Video statistics parsing explicitly reports invalid statistics.

**Q: Why can the image preview and annotated result have different sizes?**  
A: The original browser preview is the selected file, while the backend may resize the image to a maximum 1280-pixel side before inference and annotation.

**Q: What frontend limitation should you mention?**  
A: The current application is a client/API workflow. It has no login, database, persistent history, or multi-user upload management.

## 12. Backend viva questions and answers to prepare

**Q: Why Flask?**  
A: Flask is lightweight and sufficient for exposing health, image prediction, and video prediction endpoints around a Python model.

**Q: Why load the model once?**  
A: Loading a neural-network checkpoint is expensive. Keeping one loaded model avoids repeating that cost for every request.

**Q: What is the purpose of `config.py`?**  
A: It centralizes model path, confidence, IoU, upload limits, and video duration. Some limits can be overridden with environment variables.

**Q: Why convert images to RGB?**  
A: Uploaded images may contain grayscale, palette, or transparency modes. RGB gives the model and drawing code a predictable three-channel image format.

**Q: Why resize images?**  
A: A 1280-pixel maximum limits memory and processing cost while preserving the aspect ratio. It also keeps the API safer for very large camera images.

**Q: Does the backend trust the filename alone?**  
A: No. It checks allowed extensions and Pillow attempts to decode the file. For video, it additionally checks MIME type and the MP4 `ftyp` signature.

**Q: What does CORS do here?**  
A: It allows a frontend served from a different local origin/port to call Flask. The backend adds allowed-origin, header, method, and exposed-header response fields.

**Q: Why are temporary files used for video?**  
A: OpenCV needs a file-like video source and output path. The backend uses unique temporary paths and deletes them after processing.

**Q: What is the difference between HTTP 400, 413, and 500 in this project?**  
A: `400` means invalid client input, `413` means the upload exceeds a configured size limit, and `500` means an unexpected server/model processing failure.

**Q: Is severity predicted by YOLO?**  
A: No. YOLO predicts damage classes. The backend derives severity with a simple priority rule based on the detected labels.

**Q: How is video different from image inference?**  
A: Image inference calls `MODEL.predict` once. Video inference reads frames, calls `MODEL.track` for each frame, uses ByteTrack IDs, draws frames with OpenCV, and writes a new MP4.

## 13. Computer vision and YOLO viva questions

**Q: What is object detection?**  
A: It identifies what objects are present and where they are. The output combines a class label, confidence score, and bounding box for each object.

**Q: What is the difference between classification and detection?**  
A: Classification assigns a label to the whole image. Detection can assign labels to multiple regions and localize each one with a box. RoadScan needs detection because several road defects may occur in one image.

**Q: What do D00, D10, D20, and D40 represent?**  
A: They are the model's class codes for longitudinal crack, transverse crack, alligator crack, and pothole respectively.

**Q: What does a confidence score mean?**  
A: It is the model's confidence for an accepted detection. The UI displays it as a percentage, while the backend label text uses a decimal such as `0.82`.

**Q: What does a box coordinate represent?**  
A: `(x1, y1)` is the top-left corner and `(x2, y2)` is the bottom-right corner in pixels of the prepared image.

**Q: Why can the model miss a crack?**  
A: Low light, blur, poor angle, small damage, occlusion, unusual road material, or a confidence threshold that is too high can reduce detection quality.

**Q: Why can false positives happen?**  
A: Texture, shadows, stains, lane markings, or objects visually similar to damage can resemble learned patterns. The model is limited by its training distribution.

**Q: What is IoU?**  
A: Intersection over Union measures overlap between boxes. It is used in duplicate-box suppression and tracking-related matching.

**Q: What is NMS?**  
A: Non-Maximum Suppression removes overlapping lower-confidence predictions when they likely refer to the same object. Ultralytics performs the normal model post-processing.

**Q: What is ByteTrack?**  
A: ByteTrack is a multi-object tracker that associates detections across consecutive video frames and gives objects track IDs. RoadScan uses it to estimate unique damage objects instead of counting the same defect in every frame as a new object.

**Q: Does this project train YOLO?**  
A: No. The repository contains an inference application and a trained checkpoint. Training files, dataset configuration, metrics, and training scripts are not present here.

**Q: What is the difference between frame detections and unique tracked objects?**  
A: If one pothole appears in 40 frames, it may contribute 40 frame-level detections but approximately one unique tracked object when ByteTrack keeps the same ID.

## 14. End-to-end demonstration script for evaluation

Use this order during a live demonstration:

1. Start Flask on port 5000.
2. Start the Vite frontend.
3. Point out the navbar health status changing to **Model ready**.
4. Upload a road image.
5. Explain the local preview and confidence threshold.
6. Click **Analyse image** and point out the loading overlay.
7. Explain one returned box: class code, readable label, confidence, and `(x1, y1, x2, y2)` coordinates.
8. Show the annotated image, class counts, severity, and inference time.
9. Move the comparison slider and select a detection to show box highlighting.
10. Switch to video detection, upload an MP4, and explain frame processing and ByteTrack.
11. Show frame-level counts versus unique-object counts.
12. Mention limitations: image quality, training distribution, no persistent database, and human review requirement.

## 15. Strong final answer for “What is the main contribution?”

The main contribution is the integration of a trained road-damage YOLO detector into a complete usable web workflow. The project connects file upload and validation in React, HTTP communication through Flask, YOLO inference, post-processing and visualization of boxes, severity prioritization, and video tracking into one interface. It turns raw model output into information that a road-inspection user can understand and review.

## 16. Important honesty points during evaluation

- Say “trained YOLO checkpoint” rather than claiming that training occurs in this repository.
- Say that the exact dataset and model metrics are not included in the current project files.
- Explain that severity is a rule-based application summary, not a fifth YOLO class.
- Explain that the box label combines the canonical damage name and the confidence value.
- Explain that image coordinates are pixel coordinates after the backend's possible 1280-pixel resize.
- Explain that video frame counts and unique tracked objects are different measurements.
- Present the model as decision support; final road-maintenance decisions require human inspection.
