# Husker AI — Model Service

Small FastAPI service that serves the two real trained models over HTTP: husk **grading**
(EfficientNet-B0, Grade A/B/C) and pod **counting** (YOLOv8, exported to TFLite). The Spring Boot
backend calls this instead of embedding TensorFlow Lite in the JVM - TFLite's Java bindings are
Android-targeted (AAR packaging) and unreliable on a plain server JVM.

Both models are served via a raw `tf.lite.Interpreter` (see `app/grading.py`, `app/counting.py`) -
no `ultralytics`/`torch` dependency. Counting was originally driven through `ultralytics.YOLO()`
directly, but its `AutoBackend` does a strict `ast.literal_eval()` on metadata ultralytics embeds
in the `.tflite` file at export time, and that format isn't stable across `ultralytics` versions:
a model exported from a Colab notebook on a newer version failed to load here with an older pinned
one ("malformed node or string"). `app/counting.py` decodes the model's raw output tensor
(`[1, 5, 8400]` - box coords + confidence across 8400 anchors) with manual confidence-threshold +
NMS filtering instead, which also drops the `torch`/CUDA dependency bloat entirely.

## Setup

1. Train (or re-run) the two notebooks in `model/notebooks/` and download their `.tflite` exports.
2. Place them here:
   ```
   model-service/app/models/
   ├── husker_grading_model.tflite
   └── husker_counting_model.tflite
   ```
   (Not committed - binary build artifacts, not source. Counting is optional: if its file is
   missing, `/infer` still returns real grades, just with `huskCount: 0`.)
3. Point the backend at this service: set `INFERENCE_MODE=http` (defaults to `mock`, which needs
   no model files at all - see `backend/src/main/java/com/huskerai/backend/scan/MockInferenceClient.java`).

## Run locally (without Docker)

```
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Run via docker-compose

Already wired into the root `docker-compose.yml` as the `model-service` service - just drop the
`.tflite` files into `app/models/` (a live-mounted volume, no rebuild needed to swap a model) and
set `INFERENCE_MODE=http` on the `backend` service before `docker compose up`.

## API

- `GET /health` — `{"status": "ok", "gradingLoaded": bool, "countingLoaded": bool}`
- `POST /infer` — multipart form, field `image` (the photo). Returns:
  ```json
  {"grade": "A", "confidence": 0.897, "huskCount": 12}
  ```
  Moisture% and estimated weight are **not** in this response - no trained model produces either
  (no labeled training data exists for them), so the backend computes those as a documented
  heuristic from grade/husk-count instead (same one `MockInferenceClient` already used).
