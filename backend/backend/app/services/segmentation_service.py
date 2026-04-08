from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.inference.segmenter import create_placeholder_segmentation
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


def run_segmentation(db: Session, image: ImageRecord, image_root: Path) -> SegmentationResult:
    result = _get_or_create_result(db, image)
    result.status = TaskStatus.running
    db.add(result)
    db.flush()

    image_path = image_root / image.origin_path
    stem = Path(image.origin_path).stem
    relative_mask_path = Path("masks") / str(image.user_id) / f"{stem}_mask.png"
    relative_overlay_path = Path("overlays") / str(image.user_id) / f"{stem}_overlay.png"
    segmentation = create_placeholder_segmentation(
        image_path=image_path,
        mask_output_path=image_root / relative_mask_path,
        overlay_output_path=image_root / relative_overlay_path,
    )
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
