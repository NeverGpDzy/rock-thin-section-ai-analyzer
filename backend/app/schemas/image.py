from datetime import datetime

from app.models.enums import TaskStatus
from app.schemas.classification import ClassificationResultRead
from app.schemas.common import SchemaBase
from app.schemas.segmentation import SegmentationResultRead
from app.schemas.user import UserSummary


class ImageRead(SchemaBase):
    id: int
    file_name: str
    origin_url: str
    thumb_url: str
    width: int
    height: int
    file_size: int
    upload_time: datetime
    uploader: UserSummary


class ImageListItem(ImageRead):
    classification_status: TaskStatus | None = None
    segmentation_status: TaskStatus | None = None
    classification: ClassificationResultRead | None = None
    segmentation: SegmentationResultRead | None = None


class ImageDetailPayload(SchemaBase):
    image: ImageRead
    classification: ClassificationResultRead | None = None
    segmentation: SegmentationResultRead | None = None
