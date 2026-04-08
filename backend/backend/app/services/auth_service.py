from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_password_hash, verify_password
from app.models import User
from app.models.enums import RoleEnum
from app.schemas.user import UserCreate, UserUpdate


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.execute(select(User).where(User.username == username)).scalar_one_or_none()


def register_user(db: Session, payload: UserCreate) -> User:
    user = User(
        username=payload.username,
        password_hash=get_password_hash(payload.password),
        nickname=payload.nickname or payload.username,
        email=str(payload.email) if payload.email else None,
        role=RoleEnum.user,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    user = get_user_by_username(db, username)
    if not user or not verify_password(password, user.password_hash):
        return None
    return user


def update_user_profile(db: Session, user: User, payload: UserUpdate) -> User:
    if "nickname" in payload.model_fields_set:
        user.nickname = payload.nickname
    if "email" in payload.model_fields_set:
        user.email = str(payload.email) if payload.email else None
    if payload.password:
        user.password_hash = get_password_hash(payload.password)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
