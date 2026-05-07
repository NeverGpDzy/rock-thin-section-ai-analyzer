from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models import User
from app.models.enums import TaskStatus
from app.schemas.classification import ClassificationResultRead
from app.schemas.common import APIResponse
from app.services import image_service
from app.services.presenters import to_classification_read
from app.services import classification_service


router = APIRouter()


@router.post("/{image_id}/classification", response_model=APIResponse[ClassificationResultRead])
def trigger_classification(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    result = classification_service.run_classification(db, image, get_settings().storage_dir)
    message = "分类完成" if result.status == TaskStatus.success else "分类失败"
    return APIResponse(message=message, data=to_classification_read(result))


@router.get("/{image_id}/classification", response_model=APIResponse[ClassificationResultRead | None])
def get_classification_result(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    return APIResponse(message="查询成功", data=to_classification_read(image.classification_result))
