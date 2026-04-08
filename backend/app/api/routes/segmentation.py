from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models import User
from app.schemas.common import APIResponse
from app.schemas.segmentation import SegmentationResultRead
from app.services import image_service, segmentation_service
from app.services.presenters import to_segmentation_read


router = APIRouter()


@router.post("/{image_id}/segmentation", response_model=APIResponse[SegmentationResultRead])
def trigger_segmentation(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    result = segmentation_service.run_segmentation(db, image, get_settings().storage_dir)
    return APIResponse(message="分割完成", data=to_segmentation_read(result))


@router.get("/{image_id}/segmentation", response_model=APIResponse[SegmentationResultRead | None])
def get_segmentation_result(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    return APIResponse(message="查询成功", data=to_segmentation_read(image.segmentation_result))
