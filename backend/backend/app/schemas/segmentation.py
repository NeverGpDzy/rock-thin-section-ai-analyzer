from app.models.enums import TaskStatus
from app.schemas.common import SchemaBase


class SegmentationResultRead(SchemaBase):
    id: int
    status: TaskStatus
    mask_url: str | None = None
    overlay_url: str | None = None
    grain_count: int | None = None
    area_ratio: float | None = None
    model_version: str | None = None
    error_message: str | None = None
