from pathlib import Path

from app.core.config import Settings


def ensure_storage_dirs(settings: Settings) -> None:
    for name in ("originals", "thumbnails", "masks", "overlays"):
        (settings.storage_dir / name).mkdir(parents=True, exist_ok=True)


def build_storage_url(relative_path: str | None) -> str | None:
    if not relative_path:
        return None
    return f"/storage/{Path(relative_path).as_posix()}"
