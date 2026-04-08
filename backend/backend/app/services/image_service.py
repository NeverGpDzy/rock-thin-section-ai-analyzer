import io
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.models import ImageRecord, User


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}


def _load_image_bytes(upload_file: UploadFile) -> tuple[bytes, Image.Image]:
    content = upload_file.file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="上传文件为空")
    try:
        image = Image.open(io.BytesIO(content))
        image.load()
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅支持上传有效图片文件") from exc
    return content, image


def save_uploaded_image(db: Session, user: User, upload_file: UploadFile) -> ImageRecord:
    suffix = Path(upload_file.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="图片格式不受支持")

    content, image = _load_image_bytes(upload_file)
    settings = get_settings()
    relative_original_dir = Path("originals") / str(user.id)
    relative_thumb_dir = Path("thumbnails") / str(user.id)
    (settings.storage_dir / relative_original_dir).mkdir(parents=True, exist_ok=True)
    (settings.storage_dir / relative_thumb_dir).mkdir(parents=True, exist_ok=True)

    image_uuid = uuid.uuid4().hex
    stored_name = f"{image_uuid}{suffix}"
    thumb_name = f"{image_uuid}_thumb.jpg"
    original_relative_path = relative_original_dir / stored_name
    thumb_relative_path = relative_thumb_dir / thumb_name

    width, height = image.size
    image.save(settings.storage_dir / original_relative_path)

    thumbnail = image.copy()
    thumbnail.thumbnail((320, 320))
    if thumbnail.mode not in ("RGB", "L"):
        thumbnail = thumbnail.convert("RGB")
    thumbnail.save(settings.storage_dir / thumb_relative_path, format="JPEG", quality=85)

    image_record = ImageRecord(
        user_id=user.id,
        file_name=upload_file.filename or stored_name,
        origin_path=original_relative_path.as_posix(),
        thumb_path=thumb_relative_path.as_posix(),
        width=width,
        height=height,
        file_size=len(content),
    )
    db.add(image_record)
    db.commit()
    return get_image_by_id(db, image_record.id, user)


def _image_query_for_user(user: User):
    query = (
        select(ImageRecord)
        .options(
            selectinload(ImageRecord.user),
            selectinload(ImageRecord.classification_result),
            selectinload(ImageRecord.segmentation_result),
        )
        .where(ImageRecord.is_deleted.is_(False))
        .order_by(ImageRecord.upload_time.desc())
    )
    if user.role.value != "admin":
        query = query.where(ImageRecord.user_id == user.id)
    return query


def list_images(db: Session, user: User, page: int, page_size: int) -> tuple[list[ImageRecord], int]:
    count_query = select(func.count()).select_from(ImageRecord).where(ImageRecord.is_deleted.is_(False))
    if user.role.value != "admin":
        count_query = count_query.where(ImageRecord.user_id == user.id)

    total = db.execute(count_query).scalar_one()
    query = _image_query_for_user(user).offset((page - 1) * page_size).limit(page_size)
    items = db.execute(query).scalars().all()
    return items, int(total)


def get_image_by_id(db: Session, image_id: int, user: User) -> ImageRecord:
    image = db.execute(_image_query_for_user(user).where(ImageRecord.id == image_id)).scalar_one_or_none()
    if not image:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="图片不存在")
    return image


def soft_delete_image(db: Session, image: ImageRecord) -> ImageRecord:
    image.is_deleted = True
    image.deleted_at = datetime.now(UTC)
    db.add(image)
    db.commit()
    db.refresh(image)
    return image
