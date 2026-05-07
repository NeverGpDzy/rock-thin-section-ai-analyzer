from __future__ import annotations

import math
from pathlib import Path


def import_cv_stack():
    try:
        import cv2
        import numpy as np
    except ImportError as exc:
        raise RuntimeError("缺少分割依赖。请安装 numpy 和 opencv-python-headless 后重试。") from exc
    return cv2, np


def read_image_bgr(image_path: Path):
    cv2, np = import_cv_stack()
    image_bytes = np.fromfile(str(image_path), dtype=np.uint8)
    if image_bytes.size == 0:
        return None
    return cv2.imdecode(image_bytes, cv2.IMREAD_COLOR)


def write_image(image_path: Path, image) -> None:
    cv2, _ = import_cv_stack()
    suffix = image_path.suffix.lower() or ".png"
    success, encoded = cv2.imencode(suffix, image)
    if not success:
        raise RuntimeError(f"无法编码图片文件: {image_path}")
    encoded.tofile(str(image_path))


def crop_bottom_ratio(image, crop_ratio: float):
    if crop_ratio <= 0:
        return image, 0

    height = image.shape[0]
    crop_pixels = int(round(height * crop_ratio))
    if crop_pixels <= 0 or crop_pixels >= height:
        return image, 0

    return image[: height - crop_pixels, :].copy(), crop_pixels


def restore_bottom_padding(mask, crop_pixels: int, full_shape: tuple[int, int]):
    if crop_pixels <= 0:
        return mask

    _, np = import_cv_stack()
    restored = np.zeros(full_shape, dtype=np.uint8)
    restored[: full_shape[0] - crop_pixels, :] = mask
    return restored


def contour_circularity(contour) -> float:
    cv2, _ = import_cv_stack()
    area = cv2.contourArea(contour)
    perimeter = cv2.arcLength(contour, True)
    if area <= 0 or perimeter <= 0:
        return 0.0
    return float(4 * math.pi * area / (perimeter * perimeter))


def clean_binary_mask(
    mask,
    *,
    min_area: int,
    max_area_ratio: float,
    min_circularity: float,
    border_tolerance: int,
):
    cv2, np = import_cv_stack()
    height, width = mask.shape[:2]
    total_pixels = float(height * width)
    contours_info = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = contours_info[0] if len(contours_info) == 2 else contours_info[1]

    cleaned = np.zeros((height, width), dtype=np.uint8)
    kept_contours = []

    for contour in contours:
        area = cv2.contourArea(contour)
        if area < min_area:
            continue
        if area / total_pixels > max_area_ratio:
            continue

        x, y, w, h = cv2.boundingRect(contour)
        touches_border = (
            x <= border_tolerance
            or y <= border_tolerance
            or x + w >= width - border_tolerance
            or y + h >= height - border_tolerance
        )
        if touches_border:
            continue

        if contour_circularity(contour) < min_circularity:
            continue

        kept_contours.append(contour)

    if kept_contours:
        cv2.drawContours(cleaned, kept_contours, -1, 255, thickness=-1)

    return cleaned, kept_contours


def save_segmentation_outputs(original_bgr, mask, mask_output_path: Path, overlay_output_path: Path):
    cv2, np = import_cv_stack()

    mask_output_path.parent.mkdir(parents=True, exist_ok=True)
    overlay_output_path.parent.mkdir(parents=True, exist_ok=True)

    contours_info = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = contours_info[0] if len(contours_info) == 2 else contours_info[1]
    overlay = original_bgr.copy()
    if contours:
        cv2.drawContours(overlay, contours, -1, (64, 64, 255), thickness=2)

    write_image(mask_output_path, mask)
    write_image(overlay_output_path, overlay)

    area_ratio = round(float(np.count_nonzero(mask)) / float(mask.size), 4)
    return {
        "mask_path": mask_output_path,
        "overlay_path": overlay_output_path,
        "grain_count": len(contours),
        "area_ratio": area_ratio,
    }
