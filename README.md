# RoadScan

RoadScan is an AI-based web application for detecting road damage in images. It uses the existing YOLOv8s v1-2 model, selected for its stronger pothole detection performance.

## Technology stack

- Backend: Python, Flask, Ultralytics YOLO
- Frontend: React, Vite
- Styling: Tailwind CSS
- Animation: Framer Motion
- Icons: Lucide React

## Folder structure

```text
backend/
  app.py                  Flask entry point and health endpoint
  config.py               Central model path and inference settings
  requirements.txt        Python dependencies
  models/
    best.pt               Preserved copy of the v1-2 YOLO model

frontend/
  index.html              Vite HTML entry point
  package.json            Frontend dependencies and scripts
  postcss.config.js       PostCSS and Tailwind integration
  tailwind.config.js      Tailwind content configuration
  src/
    App.jsx               Initial application shell
    main.jsx              React entry point
    index.css             Tailwind directives and base styles
    components/           Reusable UI components
    pages/                Page-level views
    hooks/                Reusable React hooks
    utils/                Frontend utility functions
  public/                 Static frontend assets

photos/                   Existing sample road images
best.pt                   Original model, preserved unchanged
README.md                 Project documentation
.gitignore                Local and generated file exclusions
```

## Configuration

Model configuration is centralized in `backend/config.py`:

- `MODEL_PATH`: points to `backend/models/best.pt`
- `DEFAULT_CONF`: `0.15`
- `IOU`: `0.45`

The backend prediction endpoint and frontend results UI are implemented; final browser-level verification remains.

## Model information

- Model file: `backend/models/best.pt`
- Model: trained YOLOv8s v1-2 detector
- Model classes: `D00` Longitudinal Crack, `D10` Transverse Crack, `D20` Alligator Crack, and `D40` Pothole
- Original preserved copy: root-level `best.pt`
- Verified SHA-256 for both copies: `24707B0CAEE6DC0E505EA9D703FAFF4F818E729742F162D9FB49DDE65BBB8AA8`
- The model is loaded once when Flask starts and is never trained or modified by the application.

## Backend architecture

The backend is implemented in `backend/app.py`:

- The YOLO model is loaded once at Flask startup from `backend/models/best.pt`.
- Class IDs and names come directly from `model.names`.
- Known codes (`D00`, `D10`, `D20`, `D40`) and their full names are mapped to readable labels. Unknown model names are returned unchanged.
- Uploaded images are validated, converted to RGB, and resized to a maximum 1280 pixels on the longest side.
- YOLO results are converted into JSON and drawn on a JPEG annotation using class-specific colors.
- CORS headers allow the React frontend to call the backend from another local port.
- Prediction is not performed during module import; it runs only when `/predict` receives an image.

## API documentation

### `POST /predict`

Send a `multipart/form-data` request containing:

- `image`: required JPG, JPEG, PNG, or WEBP file.
- `conf`: optional confidence threshold from `0` to `1`; defaults to `0.15`.

Successful responses contain:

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
  "annotated_image": "<base64 JPEG>",
  "inference_ms": 55.7
}
```

Severity is `High` for any pothole, `Medium` for any alligator crack, `Low` for only longitudinal/transverse cracks, and `None` when there are no detections. Invalid files and confidence values return `400`; files above 10 MB return `413`.

### `GET /api/health`

Reports model availability, loaded class names, confidence default, and IoU configuration.

## Frontend architecture

The React/Vite frontend uses Tailwind CSS for styling, Framer Motion for animations, Lucide React for interface icons, and the native browser `fetch` API for backend communication.

Component responsibilities:

- `src/pages/HomePage.jsx`: Composes the full landing page in reading order.
- `src/components/Navbar.jsx`: RoadScan logo, navigation anchors, and model-ready status indicator.
- `src/components/Hero.jsx`: Main value proposition and primary navigation actions.
- `src/components/DetectionWorkspace.jsx`: Responsive drag-and-drop, browse, clipboard, camera, confidence, and analyse controls.
- `src/components/ScanningOverlay.jsx`: Animated scan-line and loading state shown during a request.
- `src/components/DetectionResults.jsx`: Renders the actual annotated image, severity, counts, and inference time returned by Flask.
- `src/components/ComparisonViewer.jsx`: Compares the original preview with the returned annotation and highlights selected model boxes.
- `src/components/HowItWorks.jsx`: Animated three-step product explanation.
- `src/components/Limitations.jsx`: Transparent guidance about image quality and human review.
- `src/components/Footer.jsx`: Compact product footer and stage marker.
- `src/index.css`: Font loading, dark visual foundation, reusable surface styles, and subtle grid texture.
- `src/hooks/usePrediction.js`: Owns file validation, preview lifecycle, confidence, request status, and errors.
- `src/utils/api.js`: Small `fetch` wrapper for `POST /predict`.
- `tailwind.config.js`: RoadScan colors and Space Grotesk/Inter font families.

## API integration flow

1. The user selects, drops, pastes, or captures an image. The browser validates the file type and 10 MB limit and creates a local preview URL.
2. The user chooses a confidence threshold between `0.05` and `0.60` and clicks `Analyse image`.
3. `usePrediction` passes the file and threshold to `src/utils/api.js`.
4. `api.js` sends `multipart/form-data` to `/predict`; Vite proxies that path to Flask at `http://127.0.0.1:5000` during development.
5. Flask returns the real detection JSON. The frontend displays its base64 annotated JPEG, detections, counts, severity, and inference time without generating fallback results.
6. Request failures are shown as readable error messages, while the workspace displays an animated scanning state during processing.

## Windows installation

From the project root in PowerShell:

```powershell
# Confirm Python, Node.js, and npm are available
python --version
node --version
npm --version

# Create the Python environment and install pinned backend dependencies
uv venv .venv --system-site-packages --python 3.13
uv pip install --python .\.venv\Scripts\python.exe -r .\backend\requirements.txt

# Install frontend dependencies
npm install --prefix frontend
```

The `--system-site-packages` option is used in this environment because Python's built-in `ensurepip` bootstrap is unavailable. On a normal Python installation, `python -m venv .venv` may be used instead.

To activate the virtual environment:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

To start Flask:

```powershell
.\.venv\Scripts\Activate.ps1
Set-Location backend
python app.py
```

To start React/Vite in a second terminal:

```powershell
npm run dev --prefix frontend
```

## Setup progress

Stage 2 setup and verification status:

- Flask backend scaffold created.
- React + Vite frontend scaffold created.
- Tailwind CSS, Framer Motion, and Lucide React configured.
- The v1-2 model copied into `backend/models/best.pt`; the original remains unchanged.
- Empty organizational folders created for components, pages, hooks, utils, and public assets.

Stage 3 backend verification completed on 2026-11-12:

- All eight images in `photos/` returned HTTP `200` from `/predict`.
- `Screenshot 2026-11-12 104211.png`: no detections, severity `None`.
- `Screenshot 2026-11-12 104230.png`: no detections, severity `None`.
- `Screenshot 2026-11-12 104255.png`: 1 transverse crack, severity `Low`.
- `Screenshot 2026-11-12 104323.png`: no detections, severity `None`.
- `Screenshot 2026-11-12 104358.png`: 1 alligator crack, 2 longitudinal cracks, and 2 potholes, severity `High`.
- `Screenshot 2026-11-12 104421.png`: 1 alligator crack, severity `Medium`.
- `Screenshot 2026-11-12 104507.png`: 1 pothole, severity `High`.
- `Screenshot 2026-11-12 104533.png`: 1 transverse crack, severity `Low`.
- Alias mapping, invalid upload handling, invalid confidence handling, 10 MB limit, 1280-pixel resize, and CORS preflight checks passed.

Verification completed on 2026-11-12:

- `backend/config.py` resolves `MODEL_PATH` to `backend/models/best.pt`.
- The original and copied model both remain present at `22,521,898` bytes.
- Both model files have SHA-256 `24707B0CAEE6DC0E505EA9D703FAFF4F818E729742F162D9FB49DDE65BBB8AA8`.
- Flask `3.1.3` and Ultralytics `8.4.211` import successfully with Python `3.13.1`.
- Flask `/api/health` test passes with HTTP `200` and reports the model as available.
- Backend requirements are pinned exactly in `backend/requirements.txt`.
- Frontend package versions are pinned exactly in `frontend/package.json`.
- Frontend installation and Vite build are pending because the machine cannot reach the npm registry and npm's local cache lacks the required package metadata. No `node_modules` or build output was created.
- No prediction code was added, and the YOLO model was not modified.

Stage 4 frontend foundation completed on 2026-11-12:

- Replaced the placeholder screen with a responsive RoadScan landing page.
- Added dark charcoal surfaces, amber road-warning accents, gradients, texture, rounded cards, and subtle shadows.
- Added responsive navigation, hero, upload workspace, how-it-works, limitations, and footer sections.
- Added Framer Motion animations and Lucide React icons.
- Added local file selection and drag-and-drop presentation without connecting to `/predict`.
- Package manifest contains exact versions for React, Vite, Tailwind CSS, Framer Motion, and Lucide React.
- Package JSON parsing and component import checks pass.
- `npm install` and `npm run build` remain blocked because npm cannot access the registry and its local cache lacks required package metadata; no `node_modules` or build output was created.

Stage 5 API integration completed on 2026-11-12:

- Added drag-and-drop, browse, clipboard paste, and mobile camera capture.
- Added local image preview and client-side JPG/JPEG/PNG/WEBP plus 10 MB validation.
- Added a `0.05`–`0.60` confidence slider and real `POST /predict` request handling.
- Added scanning animation, loading state, API error state, and response rendering.
- Added Vite development proxies for `/predict` and `/api` to Flask on port `5000`.
- Backend API checks with all eight real photos continue to pass; the frontend uses those actual response fields.
- Browser build execution remains unavailable because npm dependencies cannot be installed in the current network-restricted environment.

Stage 6 detection results completed on 2026-11-12:

- Added an original/annotated comparison slider using the selected original preview and Flask's base64 JPEG.
- Added total damage count, per-class counts, severity, and measured inference time from the API response.
- Added a detection list with confidence percentages, visual confidence bars, class IDs, and returned box coordinates.
- Hovering, focusing, or selecting a detection highlights its corresponding returned box on the comparison image.
- Added friendly no-damage messaging and annotated-image download buttons for both result states.
- Fresh requests using all eight supplied photos returned HTTP `200` with the expected response fields; the UI consumes those actual values only.

## Stage 7 quality assurance

QA was run on 2026-11-12 using the Flask test client, the actual model, all eight supplied photos, and in-memory image fixtures. Results:

Final frontend hardening completed on 2026-11-12:

- The navigation status now checks `/api/health` and distinguishes model-ready, checking, and backend-offline states.
- `VITE_API_BASE_URL` values are normalized so a trailing slash cannot create malformed request URLs.
- Loading state is exposed with `aria-busy` on the analysis workspace and action button.
- The footer now reflects the current Stage 7 quality-assurance milestone.

- JPG, PNG, and WEBP: passed with HTTP `200`.
- Unsupported GIF filename: passed rejection with HTTP `400` and a useful message.
- Upload at 10 MB: passed rejection with HTTP `413`.
- 2400x1600 image: passed resize verification; returned annotation was `1280x853`.
- No-damage photo: passed with severity `None` and zero detections.
- Multiple-class photo: passed with severity `High` and counts for Alligator Crack, Longitudinal Crack, and Pothole.
- Invalid confidence values `abc`, `-0.1`, and `1.1`: passed rejection with HTTP `400`.
- Severity rules: passed for `None`, `Low`, `Medium`, and `High` combinations.
- Annotated download payload: passed JPEG decoding and returned image verification.
- Backend-unavailable condition: a closed-port connection failed as expected; the frontend now reports that Flask is unavailable.
- Real-photo API regression: all eight photos returned HTTP `200`, with detection totals `0, 0, 1, 0, 5, 1, 1, 1`.
- Responsive and accessibility review: responsive Tailwind breakpoints, keyboard-focusable controls, ARIA labels, selected-state semantics, disabled loading controls, and alert messaging are present in the source.
- Frontend build: not executed successfully because npm cannot install dependencies in the current network-restricted environment; `node_modules` is absent. This is an environment limitation, not a passing build result.

## Limitations

- Model accuracy depends on image quality, lighting, camera angle, and road conditions represented in training data.
- Predictions are decision support and should be reviewed by a road or maintenance specialist.
- The current app has no authentication, database, history, or persistent upload storage.
- The development frontend depends on Flask running on port `5000`.
- Browser-level mobile and desktop visual testing still requires installing frontend dependencies and launching Vite in a machine with npm registry access.
- The application currently analyzes one uploaded image per request.

## Remaining stages

1. Run the installed frontend and backend together for browser-level verification.
2. Add any final UX refinements from real user testing.
