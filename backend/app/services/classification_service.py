from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.inference.classifier import predict_mineral
from app.models import ClassificationResult, ImageRecord
from app.models.enums import TaskStatus


def _get_or_create_result(db: Session, image: ImageRecord) -> ClassificationResult:
    result = db.execute(
        select(ClassificationResult).where(ClassificationResult.image_id == image.id)
    ).scalar_one_or_none()
    if result:
        return result
    result = ClassificationResult(image_id=image.id, status=TaskStatus.pending)
    db.add(result)
    db.flush()
    return result


def _mark_failed(db: Session, result: ClassificationResult, error: Exception) -> ClassificationResult:
    result.status = TaskStatus.failed
    result.predicted_class = None
    result.confidence = None
    result.model_version = None
    result.error_message = str(error)
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def _mark_running(db: Session, result: ClassificationResult) -> ClassificationResult:
    result.status = TaskStatus.running
    result.error_message = None
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def run_classification(db: Session, image: ImageRecord, image_root: Path) -> ClassificationResult:
    result = _get_or_create_result(db, image)
    if result.status == TaskStatus.success and result.predicted_class:
        return result

    result = _mark_running(db, result)

    try:
        prediction = predict_mineral(image_root / image.origin_path)
    except Exception as exc:
        return _mark_failed(db, result, exc)

    result.status = TaskStatus.success
    result.predicted_class = str(prediction["predicted_class"])
    result.confidence = float(prediction["confidence"])
    result.model_version = str(prediction["model_version"])
    result.error_message = None

    db.add(result)
    db.commit()
    db.refresh(result)
    return result
