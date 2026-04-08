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


def run_classification(db: Session, image: ImageRecord, image_root: Path) -> ClassificationResult:
    result = _get_or_create_result(db, image)
    result.status = TaskStatus.running
    db.add(result)
    db.flush()

    prediction = predict_mineral(image_root / image.origin_path)
    result.status = TaskStatus.success
    result.predicted_class = str(prediction["predicted_class"])
    result.confidence = float(prediction["confidence"])
    result.model_version = str(prediction["model_version"])
    result.error_message = None

    db.add(result)
    db.commit()
    db.refresh(result)
    return result
