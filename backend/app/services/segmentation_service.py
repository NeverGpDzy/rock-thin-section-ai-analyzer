from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.inference.segmenter import create_segmentation
from app.models import ImageRecord, SegmentationResult
from app.models.enums import TaskStatus


def _get_or_create_result(db: Session, image: ImageRecord) -> SegmentationResult:
    result = db.execute(
        select(SegmentationResult).where(SegmentationResult.image_id == image.id)
    ).scalar_one_or_none()
    if result:
        return result
    result = SegmentationResult(image_id=image.id, status=TaskStatus.pending)
    db.add(result)
    db.flush()
    return result


def _mark_failed(db: Session, result: SegmentationResult, error: Exception) -> SegmentationResult:
    result.status = TaskStatus.failed
    result.mask_path = None
    result.overlay_path = None
    result.grain_count = None
    result.area_ratio = None
    result.model_version = None
    result.error_message = str(error)
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def _mark_running(db: Session, result: SegmentationResult) -> SegmentationResult:
    result.status = TaskStatus.running
    result.error_message = None
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def run_segmentation(db: Session, image: ImageRecord, image_root: Path) -> SegmentationResult:
    result = _get_or_create_result(db, image)
    if result.status == TaskStatus.success and result.mask_path and result.overlay_path:
        return result

    result = _mark_running(db, result)

    image_path = image_root / image.origin_path
    stem = Path(image.origin_path).stem
    relative_mask_path = Path("masks") / str(image.user_id) / f"{stem}_mask.png"
    relative_overlay_path = Path("overlays") / str(image.user_id) / f"{stem}_overlay.png"
    try:
        segmentation = create_segmentation(
            image_path=image_path,
            mask_output_path=image_root / relative_mask_path,
            overlay_output_path=image_root / relative_overlay_path,
        )
    except Exception as exc:
        return _mark_failed(db, result, exc)

    result.status = TaskStatus.success
    result.mask_path = relative_mask_path.as_posix()
    result.overlay_path = relative_overlay_path.as_posix()
    result.grain_count = int(segmentation["grain_count"])
    result.area_ratio = float(segmentation["area_ratio"])
    result.model_version = str(segmentation["model_version"])
    result.error_message = None

    db.add(result)
    db.commit()
    db.refresh(result)
    return result
