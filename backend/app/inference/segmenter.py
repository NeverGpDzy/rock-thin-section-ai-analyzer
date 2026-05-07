from __future__ import annotations

import hashlib
import random
from pathlib import Path

from PIL import Image, ImageDraw

from app.core.config import get_settings
from app.inference.classic_segmenter import create_classic_segmentation
from app.inference.errors import InferenceConfigError
from app.inference.sam_segmenter import create_sam_segmentation


def create_placeholder_segmentation(
    image_path: Path,
    mask_output_path: Path,
    overlay_output_path: Path,
) -> dict[str, object]:
    seed = int(hashlib.sha256(image_path.name.encode("utf-8")).hexdigest()[:8], 16)
    rng = random.Random(seed)

    with Image.open(image_path) as opened:
        original = opened.convert("RGB")
        width, height = original.size
        mask = Image.new("L", (width, height), 0)
        overlay = original.copy()
        mask_draw = ImageDraw.Draw(mask)
        overlay_draw = ImageDraw.Draw(overlay)

        min_size = max(20, min(width, height) // 8)
        max_size = max(min_size + 10, min(width, height) // 3)
        grain_count = 3 + seed % 4
        total_area = 0.0

        for _ in range(grain_count):
            ellipse_width = rng.randint(min_size, max_size)
            ellipse_height = rng.randint(min_size, max_size)
            left = rng.randint(0, max(0, width - ellipse_width - 1))
            top = rng.randint(0, max(0, height - ellipse_height - 1))
            right = left + ellipse_width
            bottom = top + ellipse_height
            bbox = (left, top, right, bottom)
            mask_draw.ellipse(bbox, fill=255)
            overlay_draw.ellipse(bbox, outline=(255, 64, 64), width=max(2, min(width, height) // 120))
            total_area += ellipse_width * ellipse_height * 0.78

        mask_output_path.parent.mkdir(parents=True, exist_ok=True)
        overlay_output_path.parent.mkdir(parents=True, exist_ok=True)
        mask.save(mask_output_path)
        overlay.save(overlay_output_path)

    area_ratio = round(min(total_area / float(width * height), 0.95), 4)
    return {
        "mask_path": mask_output_path,
        "overlay_path": overlay_output_path,
        "grain_count": grain_count,
        "area_ratio": area_ratio,
        "model_version": "placeholder-segmenter-v1",
    }


def create_segmentation(
    image_path: Path,
    mask_output_path: Path,
    overlay_output_path: Path,
) -> dict[str, object]:
    settings = get_settings()
    backend = settings.segmentation_backend.lower()

    if backend == "placeholder":
        return create_placeholder_segmentation(image_path, mask_output_path, overlay_output_path)
    if backend == "classic":
        return create_classic_segmentation(image_path, mask_output_path, overlay_output_path, settings)
    if backend == "sam":
        return create_sam_segmentation(image_path, mask_output_path, overlay_output_path, settings)

    raise InferenceConfigError(f"不支持的分割后端: {settings.segmentation_backend}")
