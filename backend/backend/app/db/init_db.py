from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import engine
from app.models import User
from app.models.enums import RoleEnum


def create_db_and_tables() -> None:
    Base.metadata.create_all(bind=engine)


def create_initial_admin(db: Session) -> None:
    settings = get_settings()
    existing_admin = db.execute(select(User).where(User.username == settings.initial_admin_username)).scalar_one_or_none()
    if existing_admin:
        return

    admin = User(
        username=settings.initial_admin_username,
        password_hash=get_password_hash(settings.initial_admin_password),
        role=RoleEnum.admin,
        nickname="管理员",
        email=settings.initial_admin_email,
        is_active=True,
    )
    db.add(admin)
    db.commit()
