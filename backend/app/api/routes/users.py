from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user, get_current_admin_user
from app.db.session import get_db
from app.models import User
from app.schemas.common import APIResponse, PaginatedData
from app.schemas.user import UserAdminUpdate, UserListItem, UserRead, UserUpdate
from app.services import auth_service
from app.services.presenters import to_user_list_item, to_user_read


router = APIRouter()


@router.get("/me", response_model=APIResponse[UserRead])
def read_me(current_user: User = Depends(get_current_active_user)):
    return APIResponse(message="获取成功", data=to_user_read(current_user))


@router.put("/me", response_model=APIResponse[UserRead])
def update_me(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    updated_user = auth_service.update_user_profile(db, current_user, payload)
    return APIResponse(message="更新成功", data=to_user_read(updated_user))


@router.get("", response_model=APIResponse[PaginatedData[UserListItem]])
def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin_user),
):
    users, total = auth_service.list_users(db, page, page_size)
    return APIResponse(
        message="查询成功",
        data=PaginatedData(
            items=[to_user_list_item(item) for item in users],
            total=total,
            page=page,
            page_size=page_size,
        ),
    )


@router.put("/{user_id}", response_model=APIResponse[UserListItem])
def admin_update_user(
    user_id: int,
    payload: UserAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    target_user = auth_service.get_user_by_id(db, user_id)
    updated_user = auth_service.admin_update_user(db, current_user, target_user, payload)
    return APIResponse(message="更新成功", data=to_user_list_item(updated_user))
