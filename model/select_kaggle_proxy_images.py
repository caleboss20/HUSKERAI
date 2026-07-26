"""
One-shot selector: crops out individual "ripe" and "overripe" pods from the Kaggle Cocoa
Pod Maturity Stages dataset (using each pod's own YOLO bounding box, not the whole photo)
to use as explicitly-labeled PROXY images for Husker AI's Grade A / Grade B classes.

(No real opened-husk images exist anywhere for those two grades - this is the least-wrong
available stand-in, not a claim that these are real husk photos. See project chat log.)

Cropping to the bounding box matters: the source photos are wide tree-canopy shots with
leaves/branches/other pods in frame. Using the whole photo would hand the model a lot of
irrelevant background to key off instead of the actual pod surface - the opposite of what
we want when the real target is a close-up husk photo.

YOLO dataset layout assumed:
  <dataset_root>/
    images/   *.jpg
    labels/   *.txt   (one line per detected object: "<class_id> <x_center> <y_center> <w> <h>",
                       all normalized 0-1 relative to image size)
    data.yaml or classes.txt  (defines class_id -> class name order)

Usage:
    python select_kaggle_proxy_images.py <dataset_root>
"""

import sys
from pathlib import Path
from PIL import Image, ImageOps
import re

PROJECT_ROOT = Path(__file__).resolve().parent
GRADE_A_OUT = PROJECT_ROOT / "data" / "grade_a"
GRADE_B_OUT = PROJECT_ROOT / "data" / "grade_b"

# "ripe" -> Grade A proxy (freshest-looking intact pod)
# "overripe" -> Grade B proxy (starting to show degradation/colour change)
TARGET_CLASSES = {
    "ripe": {"out_dir": GRADE_A_OUT, "target_count": 20},
    "overripe": {"out_dir": GRADE_B_OUT, "target_count": 20},
}

IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
# Shrink each box to this fraction of its size (around the same center) before cropping, so the
# result is a surface-texture patch, not the whole pod's silhouette/edge. A clean full outline is
# an easy shortcut ("whole shape = A/B, broken fragment = C") that has nothing to do with the
# actual color/texture cues we want the model learning - see project chat log.
CROP_ZOOM_FRACTION = 0.5
MIN_BOX_FRACTION = 0.12  # skip boxes smaller than this fraction of image width/height (too low-res once zoomed further)


def load_class_names(dataset_root: Path) -> list[str]:
    yaml_candidates = list(dataset_root.glob("*.yaml")) + list(dataset_root.glob("**/data.yaml"))
    for yf in yaml_candidates:
        text = yf.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r"names:\s*\[(.*?)\]", text, re.DOTALL)
        if m:
            names = [n.strip().strip("'\"") for n in m.group(1).split(",")]
            print(f"Loaded {len(names)} class names from {yf.name}: {names}")
            return names
        m2 = re.findall(r"^\s*(\d+):\s*(\S+)", text, re.MULTILINE)
        if m2:
            ordered = [name for _, name in sorted(m2, key=lambda p: int(p[0]))]
            print(f"Loaded {len(ordered)} class names from {yf.name}: {ordered}")
            return ordered

    txt_candidates = list(dataset_root.glob("classes.txt")) + list(dataset_root.glob("**/classes.txt"))
    for tf in txt_candidates:
        names = [line.strip() for line in tf.read_text(encoding="utf-8").splitlines() if line.strip()]
        print(f"Loaded {len(names)} class names from {tf.name}: {names}")
        return names

    fallback = ["young", "immature", "mature-unripe", "ripe", "overripe", "spoilt"]
    print(
        "No data.yaml/classes.txt found - falling back to the order visually verified in chat: "
        f"{fallback}."
    )
    return fallback


def find_dir(root: Path, name: str) -> Path | None:
    if (root / name).is_dir():
        return root / name
    matches = list(root.glob(f"**/{name}"))
    return matches[0] if matches else None


def find_image_for_stem(images_dir: Path, stem: str) -> Path | None:
    for ext in IMG_EXTS:
        candidate = images_dir / f"{stem}{ext}"
        if candidate.exists():
            return candidate
    return None


def crop_box(image: Image.Image, x_center: float, y_center: float, w: float, h: float) -> Image.Image:
    img_w, img_h = image.size
    # shrink the box around its own center - see CROP_ZOOM_FRACTION comment above
    w *= CROP_ZOOM_FRACTION
    h *= CROP_ZOOM_FRACTION

    left = max(0, int((x_center - w / 2) * img_w))
    top = max(0, int((y_center - h / 2) * img_h))
    right = min(img_w, int((x_center + w / 2) * img_w))
    bottom = min(img_h, int((y_center + h / 2) * img_h))
    return image.crop((left, top, right, bottom))


def main():
    if len(sys.argv) != 2:
        print("Usage: python select_kaggle_proxy_images.py <path-to-extracted-kaggle-dataset>")
        sys.exit(1)

    dataset_root = Path(sys.argv[1]).resolve()
    if not dataset_root.exists():
        print(f"Path does not exist: {dataset_root}")
        sys.exit(1)

    images_dir = find_dir(dataset_root, "images")
    labels_dir = find_dir(dataset_root, "labels")
    if not images_dir or not labels_dir:
        print(f"Could not find images/ and labels/ under {dataset_root}")
        sys.exit(1)
    print(f"images/: {images_dir}")
    print(f"labels/: {labels_dir}")

    class_names = load_class_names(dataset_root)
    class_index = {name: i for i, name in enumerate(class_names)}
    for cls in TARGET_CLASSES:
        if cls not in class_index:
            print(f"Class '{cls}' not found in {class_names}")
            sys.exit(1)
    target_id_to_class = {class_index[c]: c for c in TARGET_CLASSES}

    label_files = list(labels_dir.glob("*.txt"))
    print(f"Found {len(label_files)} label files")

    copied = {cls: 0 for cls in TARGET_CLASSES}
    skipped_small = {cls: 0 for cls in TARGET_CLASSES}

    for cfg in TARGET_CLASSES.values():
        cfg["out_dir"].mkdir(parents=True, exist_ok=True)

    for lf in label_files:
        if all(copied[c] >= TARGET_CLASSES[c]["target_count"] for c in TARGET_CLASSES):
            break  # got everything we need

        lines = [l.strip() for l in lf.read_text(encoding="utf-8", errors="ignore").splitlines() if l.strip()]
        if not lines:
            continue

        # does this label file contain any box for a class we still need more of?
        relevant_boxes = []
        for line in lines:
            parts = line.split()
            cid = int(parts[0])
            if cid in target_id_to_class:
                cls = target_id_to_class[cid]
                if copied[cls] < TARGET_CLASSES[cls]["target_count"]:
                    x, y, w, h = map(float, parts[1:5])
                    relevant_boxes.append((cls, x, y, w, h))
        if not relevant_boxes:
            continue

        src_image_path = find_image_for_stem(images_dir, lf.stem)
        if src_image_path is None:
            continue

        with Image.open(src_image_path) as raw_image:
            # Many of these phone photos carry an EXIF orientation tag (portrait shot stored
            # as landscape pixels + a "rotate on display" flag). Image.open() does NOT apply
            # that rotation, but the YOLO box coordinates were annotated against the rotated
            # (correctly-oriented) view - so without this, crops land on the wrong region
            # entirely. exif_transpose() bakes the rotation into the actual pixel data first.
            image = ImageOps.exif_transpose(raw_image).convert("RGB")
            for i, (cls, x, y, w, h) in enumerate(relevant_boxes):
                if copied[cls] >= TARGET_CLASSES[cls]["target_count"]:
                    continue
                if w < MIN_BOX_FRACTION or h < MIN_BOX_FRACTION:
                    skipped_small[cls] += 1
                    continue
                crop = crop_box(image, x, y, w, h)
                out_name = f"{lf.stem}_box{i}.jpg"
                crop.save(TARGET_CLASSES[cls]["out_dir"] / out_name, "JPEG", quality=92)
                copied[cls] += 1

    print()
    for cls, cfg in TARGET_CLASSES.items():
        print(f"{cls}: copied {copied[cls]}/{cfg['target_count']} cropped images to {cfg['out_dir']}"
              + (f" (skipped {skipped_small[cls]} boxes too small to crop usefully)" if skipped_small[cls] else ""))


if __name__ == "__main__":
    main()
