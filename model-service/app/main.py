"""Husker AI model-service - serves the real grading (EfficientNet-B0) and counting (YOLOv8)
models over HTTP, so the Spring Boot backend doesn't have to embed TensorFlow Lite in the JVM
(its Java bindings are Android-targeted and unreliable on a plain server JVM). See
backend/src/main/java/com/huskerai/backend/scan/HttpInferenceClient.java for the caller.
"""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel

from .counting import CountingModel
from .grading import GradingModel

logger = logging.getLogger("model_service")
logging.basicConfig(level=logging.INFO)

GRADING_MODEL_PATH = os.environ.get("GRADING_MODEL_PATH", "/models/husker_grading_model.tflite")
COUNTING_MODEL_PATH = os.environ.get("COUNTING_MODEL_PATH", "/models/husker_counting_model.tflite")

models: dict[str, object] = {"grading": None, "counting": None}


@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.path.exists(GRADING_MODEL_PATH):
        models["grading"] = GradingModel(GRADING_MODEL_PATH)
        logger.info("Loaded grading model from %s", GRADING_MODEL_PATH)
    else:
        logger.warning(
            "Grading model not found at %s - /infer will fail until it's provided.",
            GRADING_MODEL_PATH,
        )

    if os.path.exists(COUNTING_MODEL_PATH):
        models["counting"] = CountingModel(COUNTING_MODEL_PATH)
        logger.info("Loaded counting model from %s", COUNTING_MODEL_PATH)
    else:
        logger.warning(
            "Counting model not found at %s - /infer will return huskCount=0 until it's provided.",
            COUNTING_MODEL_PATH,
        )
    yield


app = FastAPI(title="Husker AI Model Service", lifespan=lifespan)


class InferResponse(BaseModel):
    grade: str
    confidence: float
    huskCount: int


@app.get("/health")
def health():
    return {
        "status": "ok",
        "gradingLoaded": models["grading"] is not None,
        "countingLoaded": models["counting"] is not None,
    }


@app.post("/infer", response_model=InferResponse)
async def infer(image: UploadFile = File(...)):
    grading_model = models["grading"]
    if grading_model is None:
        raise HTTPException(status_code=503, detail="Grading model not loaded")

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image")

    try:
        grade, confidence = grading_model.predict(image_bytes)
    except Exception as exc:  # noqa: BLE001 - surfaced as a clean 500, logged for diagnosis
        logger.exception("Grading inference failed")
        raise HTTPException(status_code=500, detail=f"Grading inference failed: {exc}") from exc

    husk_count = 0
    counting_model = models["counting"]
    if counting_model is not None:
        try:
            husk_count = counting_model.predict(image_bytes)
        except Exception:  # noqa: BLE001 - counting is best-effort, don't fail the whole scan for it
            logger.exception("Counting inference failed - returning huskCount=0 for this scan")

    return InferResponse(grade=grade, confidence=confidence, huskCount=husk_count)
