from typing import TYPE_CHECKING

from sqlalchemy import Enum, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import TaskStatus
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.image import ImageRecord


class SegmentationResult(TimestampMixin, Base):
    __tablename__ = "segmentation_results"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    image_id: Mapped[int] = mapped_column(ForeignKey("images.id"), nullable=False, unique=True)
    status: Mapped[TaskStatus] = mapped_column(
        Enum(TaskStatus, native_enum=False),
        nullable=False,
        default=TaskStatus.pending,
    )
    mask_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    overlay_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    grain_count: Mapped[int | None] = mapped_column(nullable=True)
    area_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    model_version: Mapped[str | None] = mapped_column(String(100), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    image: Mapped["ImageRecord"] = relationship(back_populates="segmentation_result")
