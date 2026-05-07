from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'rock_slice.db').as_posix()}"


class Settings(BaseSettings):
    app_name: str = "岩石薄片智能分析后端"
    api_v1_prefix: str = "/api"
    secret_key: str = "change-this-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    database_url: str = DEFAULT_SQLITE_URL
    cors_origins: list[str] = Field(default_factory=lambda: ["*"])
    storage_dir: Path = BASE_DIR / "storage"
    storage_url_prefix: str = "/storage"
    initial_admin_username: str = "admin"
    initial_admin_password: str = "admin123456"
    initial_admin_email: str = "admin@example.com"
    dataset_dir: Path = BASE_DIR.parent / "dataset"
    classification_backend: str = "model"
    classifier_architecture: str = "convnext_tiny"
    classifier_model_path: Path = BASE_DIR / "artifacts" / "classifier" / "best_model.pt"
    classifier_classes_path: Path = BASE_DIR / "artifacts" / "classifier" / "class_names.json"
    classifier_device: str = "auto"
    classifier_image_size: int = 224
    segmentation_backend: str = "sam"
    segmentation_device: str = "auto"
    sam_model_type: str = "vit_b"
    sam_checkpoint_path: Path = BASE_DIR / "artifacts" / "sam" / "sam_vit_b_01ec64.pth"
    sam_points_per_side: int = 32
    sam_pred_iou_thresh: float = 0.86
    sam_stability_score_thresh: float = 0.92
    segmentation_min_area: int = 300
    segmentation_max_area_ratio: float = 0.25
    segmentation_min_circularity: float = 0.2
    segmentation_border_tolerance: int = 3
    segmentation_scale_bar_crop_ratio: float = 0.0

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_connect_args(self) -> dict[str, Any]:
        if self.database_url.startswith("sqlite"):
            return {"check_same_thread": False}
        return {}


@lru_cache
def get_settings() -> Settings:
    return Settings()
