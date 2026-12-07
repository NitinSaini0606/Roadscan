# RoadScan: Complete Project Guide

This guide explains the RoadScan project from the actual files in this repository. It is written as a study and viva guide, so technical words are explained in simple language first and then connected to the implementation.

## 0. Evidence policy used in this guide

The source code and the model checkpoint were inspected read-only. Statements marked **Verified in this project** come from the repository, the saved model metadata, or the recorded QA notes in `README.md`. Statements marked **Not present** describe information that cannot be proven from this folder. No dataset count, class metric, or training detail has been invented.

The project root contains:

```text
road_test/
├── backend/
│   ├── app.py
│   ├── config.py
│   ├── requirements.txt
│   └── models/best.pt
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
├── photos/                         # eight supplied sample images
├── best.pt                          # identical preserved copy of the model
├── README.md
└── .gitignore
```

There is no training folder, dataset folder, notebook, dataset YAML, `runs/` directory, confusion-matrix image, automated test file, or frontend `dist/` build output in the project folder.

---

## 1. Project overview

### What problem does RoadScan solve?

RoadScan helps identify visible road damage from a road photograph. Instead of requiring a person to inspect every image manually, a trained object-detection model looks for damage, marks its location, names its type, and returns a simple severity priority.

The application is decision support. It does not claim to replace a road engineer or a formal inspection. The frontend itself communicates this in `frontend/src/components/Limitations.jsx`.

### Objective

The objective is to turn one road image into useful inspection information:

1. Find damage objects in the image.
2. Localize each object with a bounding box.
3. Classify it as a longitudinal crack, transverse crack, alligator crack, or pothole.
4. Show the model confidence and counts.
5. Convert the detected classes into a simple High/Medium/Low/None priority.
6. Let the user compare the original and annotated images.

### Main features verified in the code

- Image selection by file browser, drag-and-drop, clipboard paste, and mobile camera input (`DetectionWorkspace.jsx`).
- Client-side type and 10 MB size validation (`usePrediction.js`, lines 5–10 and 28–42).
- A confidence slider from 0.05 to 0.60 in the workspace UI.
- Flask API inference using a locally loaded Ultralytics YOLO model.
- RGB conversion and maximum-long-side resizing to 1280 pixels (`backend/app.py:88–102`).
- Four canonical damage labels: D00, D10, D20, and D40.
- Per-detection box coordinates, raw class code, readable label, and confidence.
- Backend-generated annotated JPEG returned as base64.
- Counts, severity, and inference time in the JSON response.
- Original/annotation comparison slider and selectable highlighted detections.
- Download of the annotated JPEG.
- `/api/health` model readiness check.
- CORS response headers for separate local frontend/backend ports.
- Explicit error responses for missing files, bad extensions, invalid images, invalid confidence, oversized uploads, unknown endpoints, and inference failures.

### Complete technology stack

| Layer | Technology in this project | Job |
|---|---|---|
| Browser UI | React 19.1.1 | Components and stateful interface |
| Frontend tooling | Vite 7.1.7 | Development server, bundling, and `/predict` proxy |
| Styling | Tailwind CSS 3.4.17, PostCSS, Autoprefixer | Utility styling and CSS processing |
| Animation | Framer Motion 14.1.0 | Hero, loading, and result animations |
| Icons | Lucide React 0.545.0 | UI icons |
| Browser networking | Native `fetch`, `FormData` | Sends the image to Flask |
| Backend | Python and Flask 3.1.3 | HTTP API and request handling |
| Image processing | Pillow, imported as `PIL.Image` and `ImageDraw` | Decode, RGB conversion, resize, draw boxes, JPEG encoding |
| AI inference | Ultralytics 8.4.211 and YOLO | Loads `best.pt` and predicts objects |
| Model | Saved PyTorch/Ultralytics checkpoint `best.pt` | Learned detection weights and metadata |

### Why these technologies fit this project

- **React** divides the interface into reusable pieces such as upload workspace, results, navbar, and comparison viewer.
- **Vite** gives fast local development and provides the proxy that forwards frontend calls to Flask.
- **Flask** is small and appropriate for exposing one health endpoint and one prediction endpoint around a Python model.
- **Ultralytics YOLO** provides the model loader and inference pipeline, so the application does not need to implement neural-network math or non-maximum suppression manually.
- **Pillow** is enough for this application’s image decoding, resizing, drawing, and JPEG output.
- **Tailwind CSS** makes the responsive visual layout compact in JSX.
- **Framer Motion** and **Lucide React** improve presentation without affecting model inference.

---

## 2. Complete architecture

### Architecture diagram

```text
┌────────────────────────────── Browser ──────────────────────────────┐
│ React/Vite                                                        │
│                                                                    │
│ DetectionWorkspace                                                 │
│   └─ usePrediction: file, preview, confidence, loading, result      │
│          │                                                         │
│          └─ api.js: FormData(image, conf)                           │
└───────────────────────────┬────────────────────────────────────────┘
                            │ POST /predict
                            │ JSON response
                            ▼
┌──────────────────── Flask backend :5000 ────────────────────────────┐
│ app.py                                                             │
│  validate upload → Pillow RGB/resize → MODEL.predict(...)          │
│       │                         │                                   │
│       │                         ▼                                   │
│       │                Ultralytics YOLO detector                    │
│       │                         │                                   │
│       │                         └─ best.pt learned weights           │
│       │                                                             │
│       └─ boxes/classes/confidence → counts/severity → draw JPEG     │
└───────────────────────────┬────────────────────────────────────────┘
                            │ {detections, counts, severity,
                            │  annotated_image, inference_ms}
                            ▼
┌──────────────────────────── Browser ──────────────────────────────┐
│ DetectionResults → ComparisonViewer, counts, severity, download     │
└────────────────────────────────────────────────────────────────────┘
```

### End-to-end flow

1. `frontend/src/main.jsx` mounts React into the `<div id="root">` in `frontend/index.html`.
2. `App.jsx` renders `HomePage.jsx`.
3. `HomePage.jsx` renders the navbar, hero, detection workspace, explanation section, limitations, and footer.
4. `DetectionWorkspace.jsx` receives a selected, dropped, pasted, or camera image.
5. `usePrediction.js` validates the file, stores it in React state, and creates a local object URL for preview.
6. Clicking **Analyse image** calls `analyse()` in the hook.
7. `api.js` creates `FormData`, adds fields `image` and `conf`, and calls `fetch('/predict', {method: 'POST', body: formData})`.
8. During Vite development, `frontend/vite.config.js:7–10` proxies `/predict` and `/api` to `http://127.0.0.1:5000`.
9. Flask receives the multipart request in `backend/app.py:172–228`.
10. The backend validates the extension, opens the image with Pillow, converts it to RGB, and resizes it if necessary.
11. The already loaded model runs `MODEL.predict(source=image, conf=confidence, iou=IOU, verbose=False)` at `app.py:193`.
12. The backend converts YOLO boxes into plain JSON, counts canonical labels, applies the manual severity rule, draws annotations, and base64-encodes a JPEG.
13. React stores the returned object as `result`.
14. `DetectionResults.jsx` creates a data URL from the base64 JPEG and displays the comparison, severity, count cards, confidence list, box coordinates, and download button.

### File responsibility map

| Operation | File and important lines/functions |
|---|---|
| React entry point | `frontend/src/main.jsx:1–11`, `createRoot(...)` |
| Application shell | `frontend/src/App.jsx:3–5` |
| Page composition | `frontend/src/pages/HomePage.jsx:8–20` |
| Upload UI and user actions | `frontend/src/components/DetectionWorkspace.jsx` |
| File state, validation, preview, request lifecycle | `frontend/src/hooks/usePrediction.js`, `usePrediction()` |
| HTTP request | `frontend/src/utils/api.js`, `predictImage()` |
| Vite-to-Flask development proxy | `frontend/vite.config.js:6–10` |
| Model path and thresholds | `backend/config.py:4–6` |
| Flask app and inference | `backend/app.py` |
| Model loading | `backend/app.py:46–53`, `load_model()` |
| Label normalization | `backend/app.py:34–43`, `75–77` |
| Image preprocessing | `backend/app.py:80–102`, `get_upload_extension()` and `prepare_image()` |
| Box drawing and JPEG encoding | `backend/app.py:118–143` |
| Severity | `backend/app.py:146–154`, `severity_for()` |
| API endpoints | `backend/app.py:157–169` and `172–228` |
| Result rendering | `frontend/src/components/DetectionResults.jsx` |
| Image comparison and highlight boxes | `frontend/src/components/ComparisonViewer.jsx` |

### How React communicates with Flask

The frontend uses a normal browser HTTP request. It does not import Python, YOLO, or Flask. It sends a `multipart/form-data` POST. The browser automatically creates the multipart boundary because the code passes a `FormData` object and does not manually set `Content-Type`.

In development, `/predict` is a relative URL. Vite forwards it to port 5000. In another deployment, `VITE_API_BASE_URL` can provide a base URL; `api.js:1` removes a trailing slash to avoid a double slash.

### API: `GET /api/health`

Implemented at `backend/app.py:157–169`.

Example response shape:

```json
{
  "status": "ok",
  "model_path": "...\\backend\\models\\best.pt",
  "model_available": true,
  "model_loaded": true,
  "class_names": {"0": "D00", "1": "D10", "2": "D20", "3": "D40"},
  "default_conf": 0.15,
  "iou": 0.45
}
```

The exact path string depends on the machine. `Navbar.jsx:8–24` calls this endpoint once and displays **Model ready**, **Checking model**, or **Backend offline**.

### API: `POST /predict`

Request: `multipart/form-data`.

| Field | Required | Meaning |
|---|---:|---|
| `image` | Yes | JPG, JPEG, PNG, or WEBP upload |
| `conf` | No | Number from 0 to 1; omitted/empty means 0.15 |

Successful response:

```json
{
  "detections": [
    {
      "label": "Pothole",
      "class": "D40",
      "confidence": 0.82,
      "box": {"x1": 12.4, "y1": 30.1, "x2": 400.2, "y2": 290.7}
    }
  ],
  "counts": {"Pothole": 1},
  "severity": "High",
  "annotated_image": "base64 JPEG text",
  "inference_ms": 55.7
}
```

Error statuses implemented in the backend include 400 for bad request content, 413 for more than 10 MB, 404 for an unknown endpoint, and 500 for inference/internal errors.

---

## 3. Complete YOLO explanation

### Which YOLO version and variant?

**Verified:** The README identifies the model as **YOLOv8s v1-2**. The saved checkpoint’s training metadata says the base model was `yolov8s.pt`, task `detect`, project/name `road_runs/v1-2`, and Ultralytics checkpoint version `8.4.198` at training time. The application dependency is pinned to `ultralytics==8.4.211` in `backend/requirements.txt`.

The `s` means the small YOLOv8 model variant. It is smaller and faster than larger variants such as `m`, `l`, or `x`, while generally trading away some accuracy.

### Exactly where YOLO is implemented

The detector is in:

```text
road_test/backend/app.py
```

The model file actually used by the backend is:

```text
road_test/backend/models/best.pt
```

Important exact locations:

- `app.py:9`: `from ultralytics import YOLO` imports the Ultralytics wrapper.
- `config.py:4`: constructs `MODEL_PATH` pointing to `backend/models/best.pt`.
- `app.py:46–50`: `load_model()` checks that the file exists and calls `YOLO(str(MODEL_PATH))`.
- `app.py:53`: `MODEL = load_model()` loads it once when the Flask module starts.
- `app.py:54–59`: reads `MODEL.names` into an integer-to-name dictionary.
- `app.py:193`: calls `MODEL.predict(...)` for one uploaded image.
- `app.py:198–211`: reads every returned `result.boxes` object and converts it to JSON.

### What `best.pt` contains

`best.pt` is not the Python code for RoadScan. It is a saved trained model checkpoint. It contains the learned parameter values (weights), the model structure needed by Ultralytics, class-name information, and saved training metadata.

Verified facts from the checkpoint:

- File size: 22,521,898 bytes for both copies.
- Root `best.pt` and `backend/models/best.pt` have the same SHA-256 hash: `24707B0CAEE6DC0E505EA9D703FAFF4F818E729742F162D9FB49DDE65BBB8AA8`.
- Task: object detection.
- Names: `{0: D00, 1: D10, 2: D20, 3: D40}`.
- Saved base model setting: `yolov8s.pt`.

The root copy is preserved; the backend loads the copy under `backend/models` because that is the path in `config.py`.

### Local model or external API?

YOLO runs locally in the Python backend. The backend loads a local file path and invokes `MODEL.predict`. There is no call to a cloud vision service or external inference API in the project code. The browser sends the image to the local Flask server, not directly to Ultralytics’ servers.

### Architecture vs library vs weights

- **YOLO architecture:** the design of the neural network and prediction process: feature extraction, feature fusion, and detection output.
- **Ultralytics library:** the Python software that implements YOLO loading, preprocessing, inference, post-processing, and result objects. In RoadScan it is imported at `app.py:9`.
- **RoadScan trained weights:** the learned numerical values in `best.pt`. They encode what the detector learned from its training data for these four damage classes.

You need all three ideas together: the architecture defines how the network is organized, the library executes it, and the weights provide learned behavior.

### Backbone, Neck, and Detection Head

These are conceptual parts of a YOLO detector:

1. **Backbone:** extracts visual features from the image. Early layers detect simple edges and textures; deeper layers represent larger patterns such as road-surface damage.
2. **Neck:** combines features at different resolutions. Small cracks may need high-resolution features, while a large pothole can benefit from deeper context.
3. **Detection head:** predicts candidate boxes, objectness/class information, and class confidence at multiple scales. Ultralytics performs the detailed implementation; RoadScan does not reimplement these layers.

### How YOLO finds cracks and potholes

The image is converted into the numerical tensor format expected by the model. The network produces candidate detections at different positions and scales. Each candidate contains a rectangle and class-related scores. Ultralytics filters candidates by confidence and removes excessive overlap. The remaining `result.boxes` are the detections used by `app.py`.

The model does not reason in human language. It recognizes visual patterns learned during training. A crack or pothole can be missed when it is hidden, too small, poorly lit, outside the learned visual distribution, or below the confidence threshold.

### Bounding boxes, class IDs, names, and scores

- **Bounding box:** four image coordinates: `x1`, `y1`, `x2`, `y2`, representing left, top, right, and bottom.
- **Class ID:** numeric class index from the model. Here 0–3 correspond to D00, D10, D20, and D40.
- **Raw class name:** read from `MODEL_NAMES`, for example `D40`.
- **Canonical label:** readable name produced by `get_canonical_label()`, for example `Pothole`.
- **Confidence:** the model’s score for that particular predicted object. It is not the same as overall model accuracy.

### IoU and NMS

**Intersection over Union (IoU)** compares two boxes:

```text
IoU = area of overlap / area of union
```

An IoU of 0 means no overlap; 1 means identical boxes. RoadScan sets the inference IoU argument to `0.45` in `config.py:6` and passes it to `MODEL.predict` at `app.py:193`. In the Ultralytics prediction pipeline this participates in overlap filtering/NMS behavior.

**Non-Maximum Suppression (NMS)** prevents multiple highly overlapping boxes from representing the same object. It keeps the stronger candidate and suppresses sufficiently overlapping weaker candidates. This is handled by Ultralytics, not by a custom NMS function in RoadScan.

### Precision, recall, AP, and mAP

- **Precision:** of the predicted detections, how many are correct? `TP / (TP + FP)`.
- **Recall:** of the real objects, how many did the model find? `TP / (TP + FN)`.
- **AP:** average precision for one class, calculated from the precision-recall curve.
- **mAP:** mean average precision, usually averaged over classes. `mAP50` uses IoU 0.50. `mAP50-95` averages AP over IoU thresholds from 0.50 through 0.95 in 0.05 steps, so it is stricter about box localization.

RoadScan’s runtime `confidence` is a filtering threshold. It is not an AP value and is not the model’s accuracy.

### What `conf=0.15` means here

`backend/config.py:5` sets `DEFAULT_CONF = 0.15`. The frontend hook also starts at `0.15` (`usePrediction.js:15`). The client sends the selected value as `conf`; `parse_confidence()` validates it; then `app.py:193` passes it to YOLO.

At 0.15, predictions with a lower confidence are excluded by the inference pipeline. A lower threshold may reveal more weak detections but can add false positives. A higher threshold may give a cleaner list but can miss subtle cracks. The slider allows 0.05–0.60; the backend itself accepts any valid number from 0 to 1.

### How the annotated image is generated

1. YOLO returns detections.
2. `app.py:213–214` loops through the JSON-ready detections.
3. `draw_detection()` at lines 118–136 gets the box and class color.
4. It rounds box values, draws a rectangle, builds a label such as `Pothole 0.82`, paints a colored label tag, and writes white text.
5. `encode_jpeg()` at lines 139–143 saves the modified Pillow image to an in-memory JPEG with quality 90 and base64-encodes the bytes.
6. The JSON response contains the base64 text in `annotated_image`.
7. React adds `data:image/jpeg;base64,` in `DetectionResults.jsx:15` and uses it as an image URL.

---

## 4. Dataset and model training

### Dataset identification

The README describes the four RDD-style damage classes and calls the saved model `YOLOv8s v1-2`. The class codes D00, D10, D20, and D40 are the standard road-damage labels associated with RDD2022 terminology. The model checkpoint training metadata points to `/content/yolo/data.yaml`, indicating a training environment path, not a dataset file included in this repository.

**What can be safely said:** the model was trained for four road-damage detection classes matching RDD2022 labels, and the checkpoint was trained from `yolov8s.pt`.

**What is not included:** there is no `data.yaml`, RDD2022 image directory, labels directory, notebook, training script, `runs/` directory, or class-wise dataset report in this project folder. Therefore exact training/validation/test image counts and the precise country selection or preprocessing of the original dataset cannot be verified here.

### What RDD2022 means

RDD2022 is a road-damage image dataset used for computer-vision research. Images contain road scenes and annotations for damage categories. In this project’s class vocabulary:

| Code | RoadScan label | Simple meaning |
|---|---|---|
| D00 | Longitudinal Crack | Crack running generally along the direction of the road |
| D10 | Transverse Crack | Crack crossing across the road direction |
| D20 | Alligator Crack | Connected network of cracks resembling reptile skin |
| D40 | Pothole | A cavity or broken-out section of the road surface |

The names are mapped in `backend/app.py:18–23`. The model itself reports the codes; RoadScan converts them to readable labels.

### Training configuration preserved inside `best.pt`

The checkpoint’s `train_args` record contains these verified values:

| Setting | Saved value |
|---|---|
| Task | `detect` |
| Base model | `yolov8s.pt` |
| Data path at training time | `/content/yolo/data.yaml` |
| Epochs | 50 |
| Batch size | 16 |
| Image size | 640 |
| Optimizer | AdamW |
| Initial learning rate | 0.00125 |
| Final LR factor | 0.01 |
| Momentum | 0.937 |
| Weight decay | 0.0005 |
| Workers | 8 |
| Pretrained | `True` |
| Seed | 0 |
| Deterministic | `True` |
| Validation during training | `True` |
| Validation split setting | `val` |
| Project/name | `/content/drive/MyDrive/road_runs`, `v1-2` |
| AMP | `True` |
| Mosaic augmentation | 1.0 |
| Horizontal flip probability | 0.5 |
| Scale augmentation | 0.5 |
| Patience | 100 |

These are checkpoint metadata values. The application itself does not train; it only loads and predicts.

### Dataset split and image counts

Exact image counts are **not available in the repository**. The checkpoint says validation was enabled and the split argument was `val`, but that does not provide the number of images or prove the train/validation/test counts. To answer those questions precisely, locate the original `/content/yolo/data.yaml`, the dataset directories, or the training run’s label cache/report in the original training environment.

### Verified saved evaluation metrics

The checkpoint contains final recorded aggregate metrics:

| Metric | Value |
|---|---:|
| Precision | 0.54210 |
| Recall | 0.59234 |
| mAP50 | 0.58850 |
| mAP50-95 | 0.27376 |
| Validation box loss | 1.81651 |
| Validation class loss | 1.55879 |
| Validation DFL loss | 1.76622 |
| Fitness | 0.27376 |

These values are stored in the model checkpoint’s `train_metrics` under keys such as `metrics/precision(B)`. They are aggregate values; no per-class precision/recall/AP is present in the inspected checkpoint output.

There is no confusion-matrix file or class-wise metric table in the repository. Therefore a confusion matrix cannot be reproduced from the current folder alone.

### How to explain the metrics in a viva

For this saved evaluation, precision 0.54210 means approximately 54.21% of the model’s predicted boxes were correct under the evaluation procedure. Recall 0.59234 means approximately 59.234% of the ground-truth objects were found. mAP50 0.58850 evaluates detection quality with a relatively forgiving IoU requirement of 0.50. mAP50-95 0.27376 averages stricter localization requirements and is therefore lower. These are evaluation metrics, not guarantees for every uploaded image.

### Did this repository train the model?

No training code runs in RoadScan. The application is an inference application. The checkpoint metadata proves that a YOLOv8s training run existed, used 50 epochs and batch 16, and produced this checkpoint, but the training notebook/script itself is not included. In a defense, say: “The training was performed earlier; this repository contains the trained checkpoint and the inference integration, not the original training pipeline.”

---

## 5. One-image processing walkthrough

Suppose a road photo contains one pothole and two cracks.

### Step 1: The browser receives the image

The browser file input, drag-and-drop event, clipboard event, or camera input produces a JavaScript `File`. `DetectionWorkspace.jsx` passes that file to `selectFile()` from `usePrediction.js`.

### Step 2: React validates and previews it

`selectFile()` checks the MIME type or filename extension against JPG/JPEG/PNG/WEBP and rejects a file above 10 MB. If valid, it stores the file, clears old results/errors, and sets status to `idle`.

The hook’s `useEffect` creates an object URL with `URL.createObjectURL(file)`. This is only a local browser preview; it is not the model result.

### Step 3: The user starts analysis

The Analyse button calls `analyse()`. The hook changes status to `loading`, clears the old result, and calls `predictImage(file, confidence)`.

### Step 4: React sends multipart data

`frontend/src/utils/api.js:3–13` creates:

```text
FormData
  image = the File object
  conf  = selected threshold, for example "0.15"
```

It posts this to `/predict`.

### Step 5: Flask validates the upload

`predict()` checks that the request contains a file field named `image` and that the filename is not empty. `parse_confidence()` rejects non-numbers and values outside 0–1. `prepare_image()` validates the extension, opens the byte stream with Pillow, fully loads it, and converts it to RGB.

### Step 6: Flask resizes when necessary

If the longest side is greater than 1280, the backend computes a proportional scale and resizes with `Image.Resampling.LANCZOS`. This preserves aspect ratio. It does not crop the image. If the image is already at most 1280 pixels on its longest side, no resize occurs.

### Step 7: YOLO predicts

The Pillow RGB image is passed as `source=image` to `MODEL.predict`. Ultralytics internally prepares the image for the model. The saved YOLOv8s network extracts features, combines scales, predicts candidate boxes/classes/scores, and applies the configured confidence and IoU post-processing.

### Step 8: Backend converts detections

For every `box` in `result.boxes`, RoadScan reads:

- `box.cls.item()` for numeric class ID.
- `MODEL_NAMES[class_id]` for the raw code.
- `get_canonical_label()` for the readable label.
- `box.xyxy[0]` for `x1, y1, x2, y2`.
- `box.conf.item()` for confidence.

Coordinates are rounded to two decimals and confidence to four decimals.

For the example, a possible response could contain one `Pothole` D40, one `Longitudinal Crack` D00, and one `Transverse Crack` D10. The exact boxes and scores depend on the actual image; this example is about the flow, not a claimed prediction.

### Step 9: Backend counts and severity

The labels list would be:

```text
["Pothole", "Longitudinal Crack", "Transverse Crack"]
```

`Counter(labels)` would produce:

```json
{"Pothole": 1, "Longitudinal Crack": 1, "Transverse Crack": 1}
```

Because the list contains `Pothole`, the manual severity rule returns `High`.

### Step 10: Backend draws and encodes

The backend draws one colored rectangle and label tag per returned detection, encodes the final image to JPEG in memory, converts it to base64, and returns it in JSON. It does not save an output file to disk.

### Step 11: React displays the result

The hook stores the response. `DetectionResults.jsx` turns the base64 string into a data URL. `ComparisonViewer.jsx` displays the original preview and annotation under a movable split slider. The result panel shows High severity, total damage 3, class counts, inference milliseconds, and a detection list. Selecting a row highlights its returned coordinates.

---

## 6. Severity calculation

The exact implementation is `backend/app.py:146–154`:

```python
def severity_for(labels):
    if "Pothole" in labels:
        return "High"
    if "Alligator Crack" in labels:
        return "Medium"
    if labels:
        return "Low"
    return "None"
```

The precedence is:

1. Any pothole → **High**.
2. No pothole, but any alligator crack → **Medium**.
3. No pothole/alligator crack, but at least one other detection → **Low**.
4. No detections → **None**.

Important distinction: YOLO predicts the objects and their labels. It does not predict the RoadScan severity string. The `severity_for()` function is application business logic written manually by the developer. It ignores the number of detections, box area, road position, and confidence magnitude after a detection has passed the YOLO threshold. For example, one pothole and ten cracks is still High; one transverse crack is Low.

The frontend only chooses a visual style for the returned severity in `DetectionResults.jsx:7–12`; it does not recalculate severity.

---

## 7. Complete codebase explanation

### Backend

#### `backend/config.py`

Defines the model path relative to the file, avoiding a machine-specific absolute path:

- `MODEL_PATH`: `backend/models/best.pt`.
- `DEFAULT_CONF`: 0.15.
- `IOU`: 0.45.

#### `backend/requirements.txt`

Pins Flask 3.1.3 and Ultralytics 8.4.211. Pillow is used by the code and is normally installed as an Ultralytics dependency in the environment; it is not separately listed in this requirements file.

#### `backend/app.py`

- Imports base64, in-memory bytes, regular expressions, timing, `Counter`, Flask, Pillow, and YOLO.
- Defines limits, allowed extensions, class aliases, and colors.
- `normalize_class_name()` makes comparison keys lowercase and removes punctuation differences.
- `CLASS_ALIASES` supports both codes and full names.
- `load_model()` checks and loads the local checkpoint.
- `MODEL_NAMES` creates a stable class-ID lookup.
- Flask app setup sets the 10 MB maximum request size.
- `add_cors_headers()` allows browser calls from another local port.
- `get_upload_extension()` validates extensions.
- `prepare_image()` decodes, RGB-converts, and resizes.
- `parse_confidence()` validates the optional threshold.
- `draw_detection()` draws a box and confidence label.
- `encode_jpeg()` returns base64 JPEG text.
- `severity_for()` applies the manual priority rule.
- `health()` returns readiness/configuration information.
- `predict()` handles OPTIONS, validation, inference, conversion, drawing, and response JSON.
- Error handlers return readable JSON for 413, 404, and 500.
- The `__main__` block runs Flask on `0.0.0.0:5000` with debug disabled.

### Frontend entry and layout

#### `frontend/index.html`

Provides the HTML shell, viewport metadata, title, root div, and module script.

#### `frontend/src/main.jsx`

Creates the React root and renders `App` inside `StrictMode`.

#### `frontend/src/App.jsx`

Returns `HomePage`.

#### `frontend/src/pages/HomePage.jsx`

Composes the page in reading order: Navbar, Hero, DetectionWorkspace, HowItWorks, Limitations, Footer.

### Frontend components

- `Navbar.jsx`: navigation anchors and one-time `/api/health` status check.
- `Hero.jsx`: product message and navigation links; Framer Motion animations.
- `DetectionWorkspace.jsx`: upload controls, drag/drop, clipboard, camera input, confidence slider, loading overlay, and result insertion.
- `ScanningOverlay.jsx`: visual loading animation only; it does not perform inference.
- `DetectionResults.jsx`: consumes the actual backend response and shows severity, counts, detection list, inference time, and downloads.
- `ComparisonViewer.jsx`: overlays original and annotated data URLs, implements the split slider, and positions returned boxes as percentages based on the annotated image’s natural dimensions.
- `HowItWorks.jsx`: static three-step product explanation.
- `Limitations.jsx`: explains image-quality, human-review, and severity limitations.
- `Footer.jsx`: branding and stage text.

### Frontend support files

- `usePrediction.js`: central React state and lifecycle for file, preview URL, confidence, status, result, and error.
- `api.js`: the only prediction HTTP wrapper.
- `index.css`: Tailwind directives, fonts, dark base theme, and reusable CSS classes.
- `tailwind.config.js`: content paths, custom ink colors, and font families.
- `postcss.config.js`: PostCSS/Tailwind integration.
- `vite.config.js`: React plugin and backend proxy.
- `package.json`: scripts and pinned dependency versions.

### Exact location of the YOLO detector in VS Code

Open:

```text
backend/app.py
```

The model is loaded at the top level through `MODEL = load_model()` around line 53. The actual checkpoint file is:

```text
backend/models/best.pt
```

Do not confuse `frontend/src/components/ScanningOverlay.jsx` with the detector. It only displays an animation while the Python detector works.

---

## 8. Testing and error handling

### Client-side checks

`usePrediction.js` rejects unsupported MIME types/extensions and files over 10 MB before sending. It also prevents starting another request while status is `loading`. The request wrapper reports a friendly message when the backend cannot be reached.

### Backend checks

- Missing `image` field → HTTP 400.
- Empty filename → HTTP 400.
- Unsupported extension → HTTP 400.
- Bytes that Pillow cannot decode → HTTP 400.
- Confidence not numeric or outside 0–1 → HTTP 400.
- Request above Flask’s 10 MB limit → HTTP 413.
- YOLO exception → logged server-side and HTTP 500 with a generic message.
- Unknown endpoint → HTTP 404.
- Generic internal error → HTTP 500.

The extension check is based on the filename; Pillow then validates that the bytes are a real decodable image. The backend does not save uploads persistently.

### Health endpoint

`GET /api/health` verifies that the Flask process is responding and reports whether the model path exists and whether the global model object is loaded. It also returns class names and threshold settings. It is a readiness indicator, not a model-accuracy test.

### Testing recorded in `README.md`

The README records backend QA performed on 2026-11-12 using the Flask test client, actual model, eight supplied photos, and in-memory fixtures. It reports:

- All eight photos returned HTTP 200.
- Detection totals in listed order: 0, 0, 1, 0, 5, 1, 1, 1.
- Examples included no-damage results, Low severity for transverse crack, Medium for alligator crack, and High for images containing potholes.
- JPG, PNG, WEBP, invalid GIF filename, 10 MB limit, 2400×1600 resize, invalid confidence values, severity combinations, JPEG decoding, backend-unavailable behavior, alias mapping, CORS preflight, and annotated output were checked according to the README.

### Frontend verification status

The README says the frontend package installation and browser build were not successfully executed at the time of its recorded QA because the environment could not reach the npm registry and lacked the required local cache metadata. The current folder does contain `frontend/node_modules`, but no successful browser-level build/run is verified by this inspection. Therefore source-level review is available, while a completed browser verification should still be treated as unverified.

### Limitations and unverified functionality

- No authentication, database, history, or persistent upload storage.
- One image per request.
- Severity is a simple class-priority rule, not engineering damage assessment.
- Runtime behavior depends on image quality, lighting, viewpoint, and training distribution.
- No included test suite file.
- No included confusion matrix or per-class metrics.
- Browser-level desktop/mobile visual testing is not verified because dependencies were not installed successfully in the recorded environment.
- The application uses permissive `Access-Control-Allow-Origin: *`; this is acceptable for a local prototype but should be restricted in production.

---

## 9. College evaluation questions and answers

### Basic questions

#### 1. What is RoadScan?

RoadScan is a React and Flask web application that uses a locally loaded YOLO object detector to find road damage in uploaded images.

#### 2. What problem does it solve?

It reduces the effort of manually locating visible road defects in photographs and presents damage locations, labels, counts, and a priority summary.

#### 3. What is the input and output?

The input is one JPG, JPEG, PNG, or WEBP road image. The output is JSON containing detections, counts, severity, inference time, and a base64 annotated JPEG.

#### 4. What are the four classes?

D00 longitudinal crack, D10 transverse crack, D20 alligator crack, and D40 pothole.

#### 5. What is the frontend?

The React/Vite application in `frontend/`. It handles user interaction, previews, sends requests, and displays the returned result.

#### 6. What is the backend?

The Flask application in `backend/app.py`. It validates images, invokes YOLO, applies result logic, and returns the API response.

#### 7. Where is the detector?

The detector integration is in `backend/app.py`; the trained checkpoint is `backend/models/best.pt`.

#### 8. Does the browser run YOLO?

No. The browser sends the image to Flask. Python and Ultralytics run YOLO locally on the backend.

#### 9. What is Flask’s job?

Flask exposes HTTP endpoints and connects web requests to Python image/model processing. Flask itself is not the AI model.

#### 10. What is React’s job?

React manages the interface and browser state. React does not load `best.pt` and does not perform neural-network inference.

### YOLO and model questions

#### 11. Why YOLO instead of CNN classification?

A classifier normally answers what is in the image but not where each object is. RoadScan needs locations for drawing boxes and reviewing individual defects, so object detection is more appropriate.

#### 12. Why YOLOv8?

The saved checkpoint metadata identifies `yolov8s.pt`. YOLOv8 provides a practical one-stage detector with a good speed/accuracy tradeoff for a web prototype, and Ultralytics makes loading and inference straightforward.

#### 13. What does the `s` mean?

It means the small YOLOv8 variant. It is lighter and generally faster than larger variants, though usually less accurate.

#### 14. What is `best.pt`?

It is the saved trained checkpoint containing learned weights, model metadata, and class information. It is not the source code.

#### 15. How is `best.pt` loaded?

`config.py` builds the path. `load_model()` checks it exists and calls `YOLO(str(MODEL_PATH))`. `MODEL = load_model()` runs during Flask module startup.

#### 16. Did the application train YOLO?

No. The application performs inference only. The checkpoint records an earlier 50-epoch training run, but training code is not included in this repository.

#### 17. What is the Ultralytics library?

It is the Python implementation and API used to load the YOLO model, preprocess images, run inference, post-process detections, and expose result objects.

#### 18. What is the difference between architecture and weights?

Architecture is the network design. Weights are learned numbers stored in `best.pt`. The architecture defines how numbers are processed; weights determine what patterns the model learned.

#### 19. What is a bounding box?

A rectangle represented by left/top/right/bottom coordinates that localizes a detected object.

#### 20. What is a class ID?

A numeric index. In this model, 0 maps to D00, 1 to D10, 2 to D20, and 3 to D40.

#### 21. What is a confidence score?

The model’s score for one predicted object. It reflects prediction certainty under the model’s scoring process; it is not the same as test-set accuracy.

#### 22. What does `conf=0.15` mean?

It is the minimum runtime confidence threshold passed to YOLO. Predictions below it are filtered out. Lower values can increase recall and false positives; higher values can reduce false positives and miss weak damage.

#### 23. What is IoU?

Intersection over Union, the overlap ratio between two boxes. RoadScan passes IoU 0.45 to prediction post-processing.

#### 24. What is NMS?

Non-Maximum Suppression removes redundant overlapping boxes, usually keeping the higher-scoring candidate. Ultralytics handles it.

#### 25. What is mAP?

Mean Average Precision, an object-detection metric that summarizes precision-recall performance across classes and, depending on the version, IoU thresholds.

#### 26. What is the difference between mAP50 and mAP50-95?

mAP50 evaluates at IoU 0.50. mAP50-95 averages IoU thresholds 0.50–0.95, so it demands more precise localization and is usually lower.

#### 27. What are this checkpoint’s recorded metrics?

Precision 0.54210, recall 0.59234, mAP50 0.58850, and mAP50-95 0.27376. These are aggregate saved checkpoint metrics.

#### 28. Is confidence the same as accuracy?

No. Confidence belongs to one prediction. Accuracy is a broader evaluation concept over a labeled dataset. Object detectors are better described with precision, recall, AP, and mAP.

#### 29. What are Backbone, Neck, and Head?

The Backbone extracts features, the Neck fuses features across scales, and the Detection Head outputs boxes and class predictions.

#### 30. How are boxes drawn?

Pillow `ImageDraw` draws a class-colored rectangle and a label tag containing the readable class and rounded confidence. The final image is encoded to JPEG and base64.

### Dataset and training questions

#### 31. Why RDD2022?

It is a road-damage dataset vocabulary suitable for training detectors of cracks and potholes. The project’s four class codes match its road-damage terminology.

#### 32. What dataset counts did you use?

The exact counts are not in this repository. The original data YAML or training environment must be consulted; it is referenced by the checkpoint as `/content/yolo/data.yaml`.

#### 33. What were the training settings?

The checkpoint records 50 epochs, batch size 16, image size 640, AdamW optimizer, pretrained base `yolov8s.pt`, seed 0, and validation enabled.

#### 34. Is there a confusion matrix?

Not in the inspected project folder or checkpoint metadata. It must be obtained from the original training run outputs.

#### 35. What is validation?

Validation measures the model on held-out labeled images during training without updating weights, helping track generalization.

### Application-flow questions

#### 36. What happens after upload?

React validates and previews the file, sends multipart data to Flask, Flask decodes/resizes it, YOLO predicts, the backend creates JSON and an annotated JPEG, and React renders the result.

#### 37. Does RoadScan save uploaded files?

No. The backend processes the image in memory and returns the result. There is no database or persistent upload directory.

#### 38. How is severity calculated?

Any pothole gives High; otherwise any alligator crack gives Medium; otherwise any detection gives Low; no detections gives None.

#### 39. Is severity predicted by YOLO?

No. YOLO predicts damage boxes/classes/confidence. `severity_for()` is manually written business logic.

#### 40. What happens with one pothole and two cracks?

If YOLO detects all three above the selected threshold, the counts are one pothole and two crack detections, and severity is High because pothole has priority.

#### 41. Why is the image resized?

To cap the longest side at 1280 pixels, reduce memory and processing cost, and preserve aspect ratio without cropping.

#### 42. What does the health endpoint do?

It reports server status, model path, file availability, loaded state, class names, default confidence, and IoU. The navbar uses it for readiness display.

#### 43. What if the backend is stopped?

The fetch rejects, `api.js` throws “RoadScan backend is unavailable,” and the hook displays an error state. The navbar health check shows Backend offline.

#### 44. What if the file is a GIF?

The client rejects it, and the backend also rejects unsupported extensions with HTTP 400.

#### 45. What if the upload is over 10 MB?

The client rejects it before sending; Flask’s `MAX_CONTENT_LENGTH` and the 413 handler protect the backend as well.

### Advanced and improvement questions

#### 46. What is the difference between training and inference?

Training updates weights using labeled examples. Inference uses fixed weights to make predictions. RoadScan’s runtime is inference only.

#### 47. What is the difference between YOLO and Flask?

YOLO is the computer-vision detector. Flask is the web server/API layer that receives images and returns predictions.

#### 48. What is the difference between frontend and backend?

The frontend is the browser interface and user state. The backend is the Python service that has access to the local model and performs processing.

#### 49. What is the difference between AI prediction and business logic?

AI prediction is the model output: box, class, and confidence. Business logic is developer-written processing such as label aliases, counts, and severity precedence.

#### 50. What improvements could be made?

Add authentication and storage only if required, restrict CORS in production, add automated API tests, add the original training pipeline and dataset documentation, report per-class metrics and a confusion matrix, calibrate thresholds per class, support batch/video inference, improve severity using defect size and context, add deployment configuration, and perform real browser/mobile testing.

#### 51. How would you improve model reliability?

Collect representative images from the intended roads and lighting conditions, inspect label quality, balance classes, tune thresholds on a validation set, evaluate on a held-out test set, inspect false positives/negatives, and compare larger/smaller model variants.

#### 52. Why can a high-confidence result still be wrong?

Confidence is the model’s internal score, not a proof of correctness. A visually confusing pattern can receive a high score even when it is not road damage.

#### 53. Why is mAP50-95 lower than mAP50 here?

The stricter metric requires boxes to overlap ground truth accurately at several high IoU thresholds. A box can be acceptable at IoU 0.50 but imprecise at 0.75 or 0.95.

#### 54. Why are dataset counts important?

They show how much evidence supports the model and whether train/validation/test separation was appropriate. Because counts are absent here, they should not be claimed during evaluation without checking the original dataset/run.

#### 55. How would you explain the current project honestly?

It is a working inference prototype with a local trained checkpoint, a Flask API, and a React UI. Backend QA is recorded, while the original training artifacts and a successful frontend build/browser run are not included or verified in this folder.

---

## 10. Important distinctions to memorize

| Do not confuse | Correct distinction |
|---|---|
| Training vs inference | Training learns/updates weights; inference uses fixed weights. RoadScan runtime only infers. |
| Weights vs architecture | Architecture is the network design; `best.pt` contains learned values plus checkpoint metadata. |
| Confidence vs accuracy | Confidence is per prediction; accuracy/precision/recall/mAP evaluate behavior over labeled data. |
| mAP vs accuracy | mAP evaluates detection precision-recall and localization across classes/IoUs; simple accuracy is not enough for object detection. |
| YOLO vs Flask | YOLO detects objects; Flask exposes the HTTP service around it. |
| Frontend vs backend | React presents and requests; Python validates, predicts, annotates, and responds. |
| Prediction vs business logic | YOLO outputs boxes/classes/scores; RoadScan code turns them into labels, counts, severity, and UI data. |
| Preview vs annotation | The preview is a browser object URL for the original file; the annotation is a backend-generated base64 JPEG. |
| Health vs evaluation | `/api/health` checks service/model readiness; it does not measure model accuracy. |

## Final defense summary

The strongest concise explanation is:

> RoadScan is a React/Vite frontend connected to a Flask/Python backend. The user uploads one road image, React sends it as multipart form data, and Flask validates and prepares it with Pillow. Flask loads a locally stored YOLOv8s checkpoint, runs object detection for D00, D10, D20, and D40 road damage, converts the returned boxes and scores into JSON, and draws an annotated JPEG. A separate manually coded rule maps detected labels to High, Medium, Low, or None severity. React then displays the original-versus-annotated comparison, counts, confidence values, inference time, and severity. The repository contains the inference application and the trained checkpoint; exact dataset counts, the original training files, and a confusion matrix are not included.

