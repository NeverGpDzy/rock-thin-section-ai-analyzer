from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.db.init_db import create_db_and_tables, create_initial_admin
from app.db.session import SessionLocal
from app.utils.storage import ensure_storage_dirs


settings = get_settings()
ensure_storage_dirs(settings)


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_db_and_tables()
    with SessionLocal() as db:
        create_initial_admin(db)
    yield


configure_logging()
app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount(settings.storage_url_prefix, StaticFiles(directory=settings.storage_dir), name="storage")
app.include_router(api_router, prefix=settings.api_v1_prefix)
register_exception_handlers(app)


@app.get("/")
def read_root() -> dict[str, object]:
    return {"success": True, "message": "服务运行中", "data": {"app_name": settings.app_name}}
