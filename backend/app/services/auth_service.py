from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import get_password_hash, verify_password
from app.models import User
from app.models.enums import RoleEnum
from app.schemas.user import UserAdminUpdate, UserCreate, UserUpdate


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
    if not user or not user.is_active or not verify_password(password, user.password_hash):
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


def get_user_by_id(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")
    return user


def list_users(db: Session, page: int, page_size: int) -> tuple[list[User], int]:
    total = db.execute(select(func.count()).select_from(User)).scalar_one()
    users = (
        db.execute(
            select(User)
            .order_by(User.created_at.desc(), User.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return users, int(total)


def admin_update_user(
    db: Session,
    current_user: User,
    target_user: User,
    payload: UserAdminUpdate,
) -> User:
    if target_user.id == current_user.id:
        if "is_active" in payload.model_fields_set and payload.is_active is False:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="不能禁用当前管理员账号")
        if "role" in payload.model_fields_set and payload.role == RoleEnum.user:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="不能取消当前管理员权限")

    if "nickname" in payload.model_fields_set:
        target_user.nickname = payload.nickname
    if "email" in payload.model_fields_set:
        target_user.email = str(payload.email) if payload.email else None
    if "role" in payload.model_fields_set and payload.role is not None:
        target_user.role = payload.role
    if "is_active" in payload.model_fields_set and payload.is_active is not None:
        target_user.is_active = payload.is_active
    if payload.password:
        target_user.password_hash = get_password_hash(payload.password)

    db.add(target_user)
    db.commit()
    db.refresh(target_user)
    return target_user
