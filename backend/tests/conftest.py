import io
import os
import shutil
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    _ = tmp_path_factory
    temp_root = ROOT / ".pytest_runtime"
    temp_dir = temp_root / "runtime"
    shutil.rmtree(temp_root, ignore_errors=True)
    temp_dir.mkdir(parents=True, exist_ok=True)
    os.environ["DATABASE_URL"] = f"sqlite:///{(temp_dir / 'test.db').as_posix()}"
    os.environ["STORAGE_DIR"] = str(temp_dir / "storage")
    os.environ["SECRET_KEY"] = "test-secret"
    os.environ["CLASSIFICATION_BACKEND"] = "placeholder"
    os.environ["SEGMENTATION_BACKEND"] = "placeholder"

    from app.core.config import get_settings

    get_settings.cache_clear()

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client

    shutil.rmtree(temp_root, ignore_errors=True)


@pytest.fixture
def auth_headers(client: TestClient):
    client.post(
        "/api/auth/register",
        json={
            "username": "demo_user",
            "password": "demo_pass_123",
            "nickname": "演示用户",
            "email": "demo@example.com",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={"username": "demo_user", "password": "demo_pass_123"},
    )
    token = response.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(client: TestClient):
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123456"},
    )
    token = response.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_image_bytes() -> bytes:
    from PIL import Image

    image = Image.new("RGB", (256, 256), color=(120, 160, 210))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG")
    return buffer.getvalue()
