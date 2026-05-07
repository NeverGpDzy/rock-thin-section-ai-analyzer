from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from app.core.config import Settings
from app.inference.errors import InferenceConfigError, InferenceExecutionError
from app.inference.segmentation_utils import (
    clean_binary_mask,
    crop_bottom_ratio,
    import_cv_stack,
    read_image_bgr,
    restore_bottom_padding,
    save_segmentation_outputs,
)


def _import_sam_stack():
    try:
        import torch
        from segment_anything import SamAutomaticMaskGenerator, sam_model_registry
    except ImportError as exc:
        raise InferenceConfigError(
            "缺少 SAM 依赖。请安装 torch、opencv-python-headless、numpy 和 segment-anything。"
        ) from exc

    return torch, sam_model_registry, SamAutomaticMaskGenerator


def _resolve_device(settings: Settings):
    torch, _, _ = _import_sam_stack()
    if settings.segmentation_device == "auto":
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")
    return torch.device(settings.segmentation_device)


@lru_cache(maxsize=2)
def _load_mask_generator(
    checkpoint_path: str,
    model_type: str,
    device_name: str,
    points_per_side: int,
    pred_iou_thresh: float,
    stability_score_thresh: float,
    min_mask_region_area: int,
):
    torch, sam_model_registry, SamAutomaticMaskGenerator = _import_sam_stack()
    checkpoint = Path(checkpoint_path)
    if not checkpoint.exists():
        raise InferenceConfigError(
            f"SAM 权重文件不存在: {checkpoint}。请下载官方 checkpoint 并配置 SAM_CHECKPOINT_PATH。"
        )
    if model_type not in sam_model_registry:
        raise InferenceConfigError(f"不支持的 SAM 模型类型: {model_type}")

    sam = sam_model_registry[model_type](checkpoint=str(checkpoint))
    sam.to(device=torch.device(device_name))
    return SamAutomaticMaskGenerator(
        model=sam,
        points_per_side=points_per_side,
        pred_iou_thresh=pred_iou_thresh,
        stability_score_thresh=stability_score_thresh,
        min_mask_region_area=min_mask_region_area,
    )


def create_sam_segmentation(
    image_path: Path,
    mask_output_path: Path,
    overlay_output_path: Path,
    settings: Settings,
) -> dict[str, object]:
    cv2, np = import_cv_stack()
    original = read_image_bgr(image_path)
    if original is None:
        raise InferenceExecutionError(f"无法读取待分割图片: {image_path}")

    working, crop_pixels = crop_bottom_ratio(original, settings.segmentation_scale_bar_crop_ratio)
    working_rgb = cv2.cvtColor(working, cv2.COLOR_BGR2RGB)
    device = _resolve_device(settings)
    mask_generator = _load_mask_generator(
        str(settings.sam_checkpoint_path),
        settings.sam_model_type,
        str(device),
        settings.sam_points_per_side,
        settings.sam_pred_iou_thresh,
        settings.sam_stability_score_thresh,
        settings.segmentation_min_area,
    )
    masks = mask_generator.generate(working_rgb)
    if not masks:
        raise InferenceExecutionError("SAM 未返回任何候选分割区域。")

    accepted_mask = np.zeros(working.shape[:2], dtype=np.uint8)
    for item in sorted(masks, key=lambda data: data.get("area", 0), reverse=True):
        binary = item["segmentation"].astype("uint8") * 255
        cleaned, contours = clean_binary_mask(
            binary,
            min_area=settings.segmentation_min_area,
            max_area_ratio=settings.segmentation_max_area_ratio,
            min_circularity=settings.segmentation_min_circularity,
            border_tolerance=settings.segmentation_border_tolerance,
        )
        if not contours:
            continue

        candidate_area = int(np.count_nonzero(cleaned))
        if candidate_area == 0:
            continue
        overlap_area = int(np.count_nonzero(cv2.bitwise_and(accepted_mask, cleaned)))
        if overlap_area / float(candidate_area) > 0.35:
            continue
        accepted_mask = cv2.bitwise_or(accepted_mask, cleaned)

    if not np.count_nonzero(accepted_mask):
        raise InferenceExecutionError("SAM 已运行，但未筛选出符合条件的鲕粒区域。")

    restored = restore_bottom_padding(accepted_mask, crop_pixels, original.shape[:2])
    result = save_segmentation_outputs(original, restored, mask_output_path, overlay_output_path)
    result["model_version"] = f"sam-{settings.sam_model_type}"
    return result
