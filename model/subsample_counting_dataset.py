"""One-shot: samples N images (+ matching YOLO labels) from the full Kaggle Cocoa Pod Maturity
Stages dataset and downscales them, producing a much smaller zip that's actually practical to
upload to Colab. The full dataset is source photos at native phone-camera resolution (4032x3024,
~4MB each - a 3472-image / 15GB dataset); YOLO trains at 640x640 regardless, so keeping full
resolution for the upload only costs time for zero training benefit.

Usage:
    python subsample_counting_dataset.py <dataset_root> <output_dir> [--count 800] [--max-dim 1280]

<dataset_root> must contain images/ and labels/ (searched recursively, same as
select_kaggle_proxy_images.py and the counting notebook).
"""

import argparse
import random
import shutil
import zipfile
from pathlib import Path

from PIL import Image, ImageOps

IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset_root", type=Path)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--count", type=int, default=800)
    parser.add_argument("--max-dim", type=int, default=1280)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    dataset_root = args.dataset_root.resolve()
    images_dir = find_dir(dataset_root, "images")
    labels_dir = find_dir(dataset_root, "labels")
    if not images_dir or not labels_dir:
        raise SystemExit(f"Could not find images/ and labels/ under {dataset_root}")
    print(f"images/: {images_dir}")
    print(f"labels/: {labels_dir}")

    label_files = [lf for lf in labels_dir.glob("*.txt") if find_image_for_stem(images_dir, lf.stem)]
    print(f"Found {len(label_files)} labeled images")

    rng = random.Random(args.seed)
    rng.shuffle(label_files)
    sample = label_files[: args.count]
    print(f"Sampling {len(sample)} images")

    out_images = args.output_dir / "images"
    out_labels = args.output_dir / "labels"
    if args.output_dir.exists():
        shutil.rmtree(args.output_dir)
    out_images.mkdir(parents=True)
    out_labels.mkdir(parents=True)

    for i, lf in enumerate(sample):
        img_path = find_image_for_stem(images_dir, lf.stem)
        image = ImageOps.exif_transpose(Image.open(img_path)).convert("RGB")
        w, h = image.size
        scale = min(1.0, args.max_dim / max(w, h))
        if scale < 1.0:
            image = image.resize((int(w * scale), int(h * scale)), Image.BILINEAR)
        image.save(out_images / f"{lf.stem}.jpg", "JPEG", quality=88)
        shutil.copy(lf, out_labels / lf.name)
        if (i + 1) % 100 == 0:
            print(f"  {i + 1}/{len(sample)}")

    zip_path = args.output_dir.with_suffix(".zip")
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(args.output_dir.glob("**/*")):
            if f.is_file():
                zf.write(f, f.relative_to(args.output_dir))

    total_mb = sum(f.stat().st_size for f in args.output_dir.glob("**/*") if f.is_file()) / (1024 * 1024)
    zip_mb = zip_path.stat().st_size / (1024 * 1024)
    print(f"\nDone: {len(sample)} images, {total_mb:.0f} MB unzipped -> {zip_path} ({zip_mb:.0f} MB)")
    print("Upload this zip to the husker_counting_model.ipynb notebook's Section 2.")


if __name__ == "__main__":
    main()
