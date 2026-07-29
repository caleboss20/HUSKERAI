"""Counting inference: YOLOv8, single-class pod detector.

Uses a raw tf.lite.Interpreter (same as grading.py) instead of ultralytics' YOLO() wrapper.
YOLO() was tried first, but its AutoBackend does a strict ast.literal_eval() on the metadata
blob ultralytics itself embeds in the .tflite file at export time, and that format isn't
guaranteed stable across ultralytics versions - a model exported from a Colab notebook on one
version failed to load here with a pinned older version ("malformed node or string"). Driving
the interpreter directly sidesteps that whole compatibility surface: the exported model's raw
input/output tensors (input [1, 3, 640, 640] NCHW float32, output [1, 5, 8400] = 4 box coords +
1 confidence, across 8400 anchor candidates - confirmed via
model/notebooks/husker_counting_model.ipynb Section 6) are decoded manually below with
straightforward threshold + NMS filtering.
"""

import io

import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps

IMG_SIZE = 640
CONFIDENCE_THRESHOLD = 0.35
IOU_THRESHOLD = 0.45


class CountingModel:
    def __init__(self, model_path: str):
        self.interpreter = tf.lite.Interpreter(model_path=model_path)
        self.interpreter.allocate_tensors()
        self.input_details = self.interpreter.get_input_details()
        self.output_details = self.interpreter.get_output_details()

    def detect(self, image_bytes: bytes) -> list[tuple[int, int, int, int]]:
        """Returns kept boxes as (x1, y1, x2, y2) in the ORIGINAL image's pixel coordinates
        (not the 640x640 inference space) so callers can crop straight from the source image
        without a resolution loss."""
        original = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
        orig_w, orig_h = original.size
        resized = original.resize((IMG_SIZE, IMG_SIZE), Image.BILINEAR)
        arr = np.asarray(resized, dtype=np.float32) / 255.0  # HWC
        arr = np.transpose(arr, (2, 0, 1))[None, ...]  # -> [1, 3, 640, 640] NCHW

        self.interpreter.set_tensor(self.input_details[0]["index"], arr)
        self.interpreter.invoke()
        raw = self.interpreter.get_tensor(self.output_details[0]["index"])[0]  # [5, 8400]

        scores = raw[4]
        keep = scores >= CONFIDENCE_THRESHOLD
        if not np.any(keep):
            return []

        boxes_xyxy = self._xywh_to_xyxy(raw[:4, keep].T)
        kept_indices = self._nms(boxes_xyxy, scores[keep], IOU_THRESHOLD)

        # Model output coords are normalized [0, 1] relative to the 640x640 input (confirmed by
        # inspecting raw values - max ~0.99, never anywhere near 640), not pixels in that space.
        # Since the 640x640 resize covers the whole original frame with no letterboxing, a
        # normalized coordinate maps directly to the same fraction of the original image.
        scale_x = orig_w
        scale_y = orig_h
        results = []
        for i in kept_indices:
            x1, y1, x2, y2 = boxes_xyxy[i]
            results.append(
                (
                    max(0, int(x1 * scale_x)),
                    max(0, int(y1 * scale_y)),
                    min(orig_w, int(x2 * scale_x)),
                    min(orig_h, int(y2 * scale_y)),
                )
            )
        return results

    @staticmethod
    def _xywh_to_xyxy(boxes: np.ndarray) -> np.ndarray:
        x, y, w, h = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
        return np.stack([x - w / 2, y - h / 2, x + w / 2, y + h / 2], axis=1)

    @staticmethod
    def _nms(boxes: np.ndarray, scores: np.ndarray, iou_threshold: float) -> list:
        order = scores.argsort()[::-1]
        keep = []
        while order.size > 0:
            i = order[0]
            keep.append(i)
            if order.size == 1:
                break
            ious = CountingModel._iou(boxes[i], boxes[order[1:]])
            order = order[1:][ious <= iou_threshold]
        return keep

    @staticmethod
    def _iou(box: np.ndarray, boxes: np.ndarray) -> np.ndarray:
        x1 = np.maximum(box[0], boxes[:, 0])
        y1 = np.maximum(box[1], boxes[:, 1])
        x2 = np.minimum(box[2], boxes[:, 2])
        y2 = np.minimum(box[3], boxes[:, 3])
        inter = np.maximum(0, x2 - x1) * np.maximum(0, y2 - y1)
        area_box = (box[2] - box[0]) * (box[3] - box[1])
        area_boxes = (boxes[:, 2] - boxes[:, 0]) * (boxes[:, 3] - boxes[:, 1])
        union = area_box + area_boxes - inter
        return inter / np.maximum(union, 1e-9)
