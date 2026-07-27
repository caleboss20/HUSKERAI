# Husker AI — Models

Training pipelines for both of Husker AI's models: husk **grading** (EfficientNet-B0 classifier,
Grade A/B/C) and pod **counting** (YOLOv8 detector). See the project chat log / competition
writeup for the full methodology and the known data limitations each addresses.

## Contents

- `notebooks/husker_grading_model.ipynb` — grading model training notebook (Colab-ready: upload,
  GPU runtime, run top to bottom). Produces `husker_grading_model.tflite` on export.
- `notebooks/husker_counting_model.ipynb` — counting model training notebook (Colab-ready, same
  pattern). Trains a single-class YOLOv8n pod detector on the Kaggle Cocoa Pod Maturity Stages
  dataset's real per-pod bounding boxes (all six maturity classes remapped to one `cocoa_pod`
  class, since counting doesn't care about maturity stage). Produces `husker_counting_model.tflite`.
- `select_kaggle_proxy_images.py` — one-shot script that crops "ripe"/"overripe" pod images out
  of the Kaggle Cocoa Pod Maturity Stages dataset as Grade A/B proxy data (no real opened-husk
  images exist for those two grades yet - see chat log for why and the honest framing around it).
  Uses the same downloaded dataset as the counting notebook above.

Both `.tflite` files are embedded directly in the Spring Boot backend at runtime (see
`backend/src/main/java/com/huskerai/backend/scan/TfLiteInferenceClient.java`) - not committed here
(binary build artifacts, not source); see that class's javadoc for where they're expected to live.

## Data (not committed - set this up locally before training)

Training images are deliberately **not** in this repo (large binaries, not app source). Recreate
the expected structure before running the notebook:

```
model/data/
├── grade_a/   <- ~20 images, output of select_kaggle_proxy_images.py ("ripe" class)
├── grade_b/   <- ~20 images, output of select_kaggle_proxy_images.py ("overripe" class)
└── grade_c/   <- 200+ real field-collected husk images (primary dataset)
```

1. Download the Kaggle dataset: `aidooben/cocoa-pod-maturity-stages-dataset`.
2. `python select_kaggle_proxy_images.py <path-to-extracted-kaggle-dataset>` — populates
   `data/grade_a/` and `data/grade_b/`.
3. Copy the real field-collected Grade C images into `data/grade_c/`.
4. Zip the `data/` folder and upload it in the notebook's Section 2.

## Known limitation

Grade C is real, field-collected data. Grade A/B are currently a weak-supervision proxy (Kaggle
pod-maturity images, not real husks) pending the team's own field collection. Report Grade C
results as validated; treat Grade A/B as a provisional baseline. See chat log for the full
reasoning and why this is the honest framing to use with competition judges.
