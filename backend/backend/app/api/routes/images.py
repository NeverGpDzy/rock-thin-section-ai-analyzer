from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models import User
from app.schemas.common import APIResponse, EmptyData, PaginatedData
from app.schemas.image import ImageDetailPayload, ImageListItem
from app.services import image_service
from app.services.presenters import to_image_detail, to_image_list_item


router = APIRouter()


@router.post("/upload", response_model=APIResponse[ImageDetailPayload], status_code=status.HTTP_201_CREATED)
def upload_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.save_uploaded_image(db, current_user, file)
    return APIResponse(message="上传成功", data=to_image_detail(image))


@router.get("", response_model=APIResponse[PaginatedData[ImageListItem]])
def list_uploaded_images(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    images, total = image_service.list_images(db, current_user, page, page_size)
    return APIResponse(
        message="查询成功",
        data=PaginatedData(
            items=[to_image_list_item(item) for item in images],
            total=total,
            page=page,
            page_size=page_size,
        ),
    )


@router.get("/{image_id}", response_model=APIResponse[ImageDetailPayload])
def get_image_detail(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    return APIResponse(message="查询成功", data=to_image_detail(image))


@router.delete("/{image_id}", response_model=APIResponse[EmptyData])
def delete_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    image = image_service.get_image_by_id(db, image_id, current_user)
    image_service.soft_delete_image(db, image)
    return APIResponse(message="删除成功", data=None)
