from app.models import ClassificationResult, ImageRecord, SegmentationResult, User
from app.schemas.classification import ClassificationResultRead
from app.schemas.image import ImageDetailPayload, ImageListItem, ImageRead
from app.schemas.segmentation import SegmentationResultRead
from app.schemas.user import UserListItem, UserRead, UserSummary
from app.utils.storage import build_storage_url


def to_user_summary(user: User) -> UserSummary:
    return UserSummary(
        id=user.id,
        username=user.username,
        nickname=user.nickname,
        role=user.role,
    )


def to_user_read(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        username=user.username,
        nickname=user.nickname,
        role=user.role,
        email=user.email,
        is_active=user.is_active,
    )


def to_user_list_item(user: User) -> UserListItem:
    return UserListItem(
        **to_user_read(user).model_dump(),
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


def to_image_read(image: ImageRecord) -> ImageRead:
    return ImageRead(
        id=image.id,
        file_name=image.file_name,
        origin_url=build_storage_url(image.origin_path) or "",
        thumb_url=build_storage_url(image.thumb_path) or "",
        width=image.width,
        height=image.height,
        file_size=image.file_size,
        upload_time=image.upload_time,
        uploader=to_user_summary(image.user),
    )


def to_image_list_item(image: ImageRecord) -> ImageListItem:
    return ImageListItem(
        **to_image_read(image).model_dump(),
        classification_status=image.classification_result.status if image.classification_result else None,
        segmentation_status=image.segmentation_result.status if image.segmentation_result else None,
        classification=to_classification_read(image.classification_result),
        segmentation=to_segmentation_read(image.segmentation_result),
    )


def to_classification_read(result: ClassificationResult | None) -> ClassificationResultRead | None:
    if not result:
        return None
    return ClassificationResultRead(
        id=result.id,
        status=result.status,
        predicted_class=result.predicted_class,
        confidence=result.confidence,
        model_version=result.model_version,
        error_message=result.error_message,
    )


def to_segmentation_read(result: SegmentationResult | None) -> SegmentationResultRead | None:
    if not result:
        return None
    return SegmentationResultRead(
        id=result.id,
        status=result.status,
        mask_url=build_storage_url(result.mask_path),
        overlay_url=build_storage_url(result.overlay_path),
        grain_count=result.grain_count,
        area_ratio=result.area_ratio,
        model_version=result.model_version,
        error_message=result.error_message,
    )


def to_image_detail(image: ImageRecord) -> ImageDetailPayload:
    return ImageDetailPayload(
        image=to_image_read(image),
        classification=to_classification_read(image.classification_result),
        segmentation=to_segmentation_read(image.segmentation_result),
    )
