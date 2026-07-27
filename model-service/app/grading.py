"""Grading inference: EfficientNet-B0, Grade A/B/C.

Preprocessing here must match the training notebook (model/notebooks/husker_grading_model.ipynb)
exactly: 224x224 bilinear resize, raw 0-255 float32 pixels (no separate normalization - classic
tf.keras.applications.efficientnet.preprocess_input is a no-op; the model's own base layers handle
rescaling internally), NHWC input, softmax output in [grade_a, grade_b, grade_c] order.
"""

import io

import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps

IMG_SIZE = (224, 224)
GRADE_LABELS = ["A", "B", "C"]  # index-aligned with the training notebook's CLASSES list


class GradingModel:
    def __init__(self, model_path: str):
        self.interpreter = tf.lite.Interpreter(model_path=model_path)
        self.interpreter.allocate_tensors()
        self.input_details = self.interpreter.get_input_details()
        self.output_details = self.interpreter.get_output_details()

    def predict(self, image_bytes: bytes) -> tuple[str, float]:
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
        image = image.resize(IMG_SIZE, Image.BILINEAR)
        arr = np.asarray(image, dtype=np.float32)[None, ...]

        self.interpreter.set_tensor(self.input_details[0]["index"], arr)
        self.interpreter.invoke()
        probs = self.interpreter.get_tensor(self.output_details[0]["index"])[0]

        idx = int(np.argmax(probs))
        return GRADE_LABELS[idx], float(probs[idx])
