from datetime import datetime

from pydantic import Field

from app.models.enums import RoleEnum
from app.schemas.common import SchemaBase


class UserCreate(SchemaBase):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=128)
    nickname: str | None = Field(default=None, max_length=50)
    email: str | None = Field(default=None, max_length=120)


class UserLogin(SchemaBase):
    username: str
    password: str


class UserUpdate(SchemaBase):
    nickname: str | None = Field(default=None, max_length=50)
    email: str | None = Field(default=None, max_length=120)
    password: str | None = Field(default=None, min_length=6, max_length=128)


class UserAdminUpdate(SchemaBase):
    nickname: str | None = Field(default=None, max_length=50)
    email: str | None = Field(default=None, max_length=120)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    role: RoleEnum | None = None
    is_active: bool | None = None


class UserSummary(SchemaBase):
    id: int
    username: str
    nickname: str | None = None
    role: RoleEnum


class UserRead(UserSummary):
    email: str | None = None
    is_active: bool


class UserListItem(UserRead):
    created_at: datetime
    updated_at: datetime
