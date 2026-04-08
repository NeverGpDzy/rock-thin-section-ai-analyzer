from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.db.session import get_db
from app.schemas.common import APIResponse
from app.schemas.token import TokenPayload
from app.schemas.user import UserCreate, UserLogin, UserRead
from app.services import auth_service
from app.services.presenters import to_user_read


router = APIRouter()


@router.post("/register", response_model=APIResponse[UserRead], status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    existing_user = auth_service.get_user_by_username(db, payload.username)
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="用户名已存在")
    user = auth_service.register_user(db, payload)
    return APIResponse(message="注册成功", data=to_user_read(user))


@router.post("/login", response_model=APIResponse[TokenPayload])
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = auth_service.authenticate_user(db, payload.username, payload.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误")
    token = create_access_token(user.id)
    return APIResponse(message="登录成功", data=TokenPayload(access_token=token))
