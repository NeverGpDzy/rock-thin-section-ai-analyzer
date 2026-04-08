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
