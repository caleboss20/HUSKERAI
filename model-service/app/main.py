"""Husker AI model-service - serves the real grading (EfficientNet-B0) and counting (YOLOv8)
models over HTTP, so the Spring Boot backend doesn't have to embed TensorFlow Lite in the JVM
(its Java bindings are Android-targeted and unreliable on a plain server JVM). See
backend/src/main/java/com/huskerai/backend/scan/HttpInferenceClient.java for the caller.
"""

import io
import logging
import os
from contextlib import asynccontextmanager

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, ImageOps
from pydantic import BaseModel

from .counting import CountingModel
from .grading import GradingModel

logger = logging.getLogger("model_service")
logging.basicConfig(level=logging.INFO)

GRADING_MODEL_PATH = os.environ.get("GRADING_MODEL_PATH", "/models/husker_grading_model.tflite")
COUNTING_MODEL_PATH = os.environ.get("COUNTING_MODEL_PATH", "/models/husker_counting_model.tflite")

# The grading model is a plain 3-way softmax (A/B/C) - it has no "not a husk" class, so it always
# picks the closest of the three even for a completely unrelated photo. Rejecting low-confidence
# predictions is an honest interim mitigation, not a real fix: a confidently-wrong prediction on an
# out-of-distribution image would still slip through. The real fix is a trained 4th "not_a_husk"
# class on real negative examples - documented as a follow-up, not done here.
GRADING_CONFIDENCE_THRESHOLD = 0.6

# Small padding around each detected box before cropping, so the crop isn't razor-tight against
# the counting model's (imperfect) box edges.
CROP_MARGIN_RATIO = 0.08

# Tie-break when two+ grades have the same husk count in a pile: prefer the lower grade, so a
# mixed pile is never reported more favorably than the evidence actually supports.
GRADE_TIE_BREAK_PREFERENCE = ["C", "B", "A"]

# ORB feature-match count above which two photos are considered to show the same physical area -
# used to warn a farmer off taking a near-duplicate shot of a pile, not to actually merge images.
# Calibrated empirically against real cocoa-pod photos, not guessed: unrelated photos scored
# 25-94 good matches; two genuinely non-overlapping crops of the SAME source photo (same
# background/lighting context but literally no shared content) scored ~106 - higher than unrelated
# photos, since shared scene context alone produces some matches; a real ~40% overlapping crop
# pair scored 398. The threshold sits well clear of the 106 non-overlap ceiling and the 398
# real-overlap floor, since a false "retake" warning is worse for the farmer than occasionally
# missing a mild overlap.
OVERLAP_GOOD_MATCH_THRESHOLD = 200
ORB_FEATURES = 800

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
            "Counting model not found at %s - /infer will fall back to whole-photo grading "
            "until it's provided.",
            COUNTING_MODEL_PATH,
        )
    yield


app = FastAPI(title="Husker AI Model Service", lifespan=lifespan)


class GradeBreakdownEntry(BaseModel):
    grade: str
    count: int


class InferResponse(BaseModel):
    grade: str
    confidence: float
    huskCount: int
    gradeBreakdown: list[GradeBreakdownEntry]


class OverlapResponse(BaseModel):
    overlapping: bool
    overlapScore: int


@app.get("/health")
def health():
    return {
        "status": "ok",
        "gradingLoaded": models["grading"] is not None,
        "countingLoaded": models["counting"] is not None,
    }


def _crop_with_margin(image: Image.Image, box: tuple[int, int, int, int]) -> bytes | None:
    """None for a degenerate box (zero/negative width or height after clamping to the image
    bounds) - can happen for a box right at the image edge after the counting model's coordinate
    scaling rounds it down to nothing. Rare, but real: skip it rather than crash the request."""
    x1, y1, x2, y2 = box
    mx, my = int((x2 - x1) * CROP_MARGIN_RATIO), int((y2 - y1) * CROP_MARGIN_RATIO)
    img_w, img_h = image.size
    left, top = max(0, x1 - mx), max(0, y1 - my)
    right, bottom = min(img_w, x2 + mx), min(img_h, y2 + my)
    if right <= left or bottom <= top:
        return None
    buf = io.BytesIO()
    image.crop((left, top, right, bottom)).save(buf, format="JPEG")
    return buf.getvalue()


def _dominant_grade(tally: dict[str, list[float]]) -> str:
    return max(
        (g for g in tally if tally[g]),
        key=lambda g: (len(tally[g]), -GRADE_TIE_BREAK_PREFERENCE.index(g)),
    )


@app.post("/infer", response_model=InferResponse)
async def infer(images: list[UploadFile] = File(...)):
    grading_model = models["grading"]
    if grading_model is None:
        raise HTTPException(status_code=503, detail="Grading model not loaded")

    counting_model = models["counting"]
    tally: dict[str, list[float]] = {"A": [], "B": [], "C": []}
    total_husks = 0

    for image_file in images:
        image_bytes = await image_file.read()
        if not image_bytes:
            continue

        boxes: list[tuple[int, int, int, int]] = []
        if counting_model is not None:
            try:
                boxes = counting_model.detect(image_bytes)
            except Exception:  # noqa: BLE001 - one bad image shouldn't sink the whole batch
                logger.exception("Counting inference failed for one image - treating as no detections")

        if boxes:
            try:
                pil_image = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
            except Exception:  # noqa: BLE001
                logger.exception("Could not open one image for cropping - skipping it")
                continue
            total_husks += len(boxes)
            for box in boxes:
                try:
                    crop_bytes = _crop_with_margin(pil_image, box)
                    if crop_bytes is None:
                        continue
                    grade, confidence = grading_model.predict(crop_bytes)
                except Exception:  # noqa: BLE001
                    logger.exception("Grading inference failed for a husk crop - skipping it")
                    continue
                if confidence >= GRADING_CONFIDENCE_THRESHOLD:
                    tally[grade].append(confidence)
        else:
            # No detected boxes (or no counting model loaded) - fall back to classifying the whole
            # photo as one unit, exactly the original single-husk-fills-frame behavior.
            try:
                grade, confidence = grading_model.predict(image_bytes)
            except Exception as exc:  # noqa: BLE001 - surfaced as a clean 500, logged for diagnosis
                logger.exception("Grading inference failed")
                raise HTTPException(status_code=500, detail=f"Grading inference failed: {exc}") from exc
            if confidence >= GRADING_CONFIDENCE_THRESHOLD:
                tally[grade].append(confidence)
                total_husks += 1

    if sum(len(v) for v in tally.values()) == 0:
        raise HTTPException(
            status_code=422,
            detail="No cocoa husk detected in this photo - please retake with the husk clearly visible and well-lit.",
        )

    dominant_grade = _dominant_grade(tally)
    dominant_confidence = sum(tally[dominant_grade]) / len(tally[dominant_grade])
    breakdown = [GradeBreakdownEntry(grade=g, count=len(tally[g])) for g in ("A", "B", "C") if tally[g]]

    return InferResponse(
        grade=dominant_grade,
        confidence=dominant_confidence,
        huskCount=total_husks,
        gradeBreakdown=breakdown,
    )


@app.post("/overlap-check", response_model=OverlapResponse)
async def overlap_check(image1: UploadFile = File(...), image2: UploadFile = File(...)):
    """Used while a farmer is taking multiple shots of one husk pile, to warn them off
    re-photographing the same section (which would double-count husks in the final tally).
    ORB keypoint matching, not full stitching - just needs an overlap *signal*, not a seamless
    blend, and husks look too similar to each other for the individual-object re-identification
    approach to be reliable here."""
    bytes1 = await image1.read()
    bytes2 = await image2.read()

    img1 = _to_gray_cv(bytes1)
    img2 = _to_gray_cv(bytes2)

    orb = cv2.ORB_create(nfeatures=ORB_FEATURES)
    kp1, des1 = orb.detectAndCompute(img1, None)
    kp2, des2 = orb.detectAndCompute(img2, None)

    if des1 is None or des2 is None or len(kp1) == 0 or len(kp2) == 0:
        return OverlapResponse(overlapping=False, overlapScore=0)

    matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    matches = matcher.match(des1, des2)
    good_matches = [m for m in matches if m.distance < 60]

    return OverlapResponse(
        overlapping=len(good_matches) >= OVERLAP_GOOD_MATCH_THRESHOLD,
        overlapScore=len(good_matches),
    )


def _to_gray_cv(image_bytes: bytes) -> np.ndarray:
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("L")
    return np.array(image)
