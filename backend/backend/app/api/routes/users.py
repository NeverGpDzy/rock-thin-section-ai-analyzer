from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_active_user
from app.db.session import get_db
from app.models import User
from app.schemas.common import APIResponse
from app.schemas.user import UserRead, UserUpdate
from app.services import auth_service
from app.services.presenters import to_user_read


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
