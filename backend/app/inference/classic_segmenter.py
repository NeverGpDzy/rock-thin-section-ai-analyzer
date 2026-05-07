from __future__ import annotations

from pathlib import Path

from app.core.config import Settings
from app.inference.errors import InferenceExecutionError
from app.inference.segmentation_utils import (
    clean_binary_mask,
    crop_bottom_ratio,
    import_cv_stack,
    read_image_bgr,
    restore_bottom_padding,
    save_segmentation_outputs,
)


def create_classic_segmentation(
    image_path: Path,
    mask_output_path: Path,
    overlay_output_path: Path,
    settings: Settings,
) -> dict[str, object]:
    cv2, _ = import_cv_stack()

    original = read_image_bgr(image_path)
    if original is None:
        raise InferenceExecutionError(f"无法读取待分割图片: {image_path}")

    working, crop_pixels = crop_bottom_ratio(original, settings.segmentation_scale_bar_crop_ratio)
    gray = cv2.cvtColor(working, cv2.COLOR_BGR2GRAY)
    gray = cv2.GaussianBlur(gray, (7, 7), 0)

    _, otsu_mask = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    adaptive_mask = cv2.adaptiveThreshold(
        gray,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV,
        51,
        2,
    )
    binary = cv2.bitwise_or(otsu_mask, adaptive_mask)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    binary = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel, iterations=1)
    binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel, iterations=2)

    cleaned, contours = clean_binary_mask(
        binary,
        min_area=settings.segmentation_min_area,
        max_area_ratio=settings.segmentation_max_area_ratio,
        min_circularity=settings.segmentation_min_circularity,
        border_tolerance=settings.segmentation_border_tolerance,
    )

    if not contours:
        raise InferenceExecutionError("经典分割未找到符合条件的鲕粒候选区域。")

    restored = restore_bottom_padding(cleaned, crop_pixels, original.shape[:2])
    result = save_segmentation_outputs(original, restored, mask_output_path, overlay_output_path)
    result["model_version"] = "classic-segmenter-v1"
    return result
