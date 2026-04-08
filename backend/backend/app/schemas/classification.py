from app.models.enums import TaskStatus
from app.schemas.common import SchemaBase


class ClassificationResultRead(SchemaBase):
    id: int
    status: TaskStatus
    predicted_class: str | None = None
    confidence: float | None = None
    model_version: str | None = None
    error_message: str | None = None
