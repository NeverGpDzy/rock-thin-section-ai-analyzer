from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict


T = TypeVar("T")
EmptyData = None


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class APIResponse(SchemaBase, Generic[T]):
    success: bool = True
    message: str = "ok"
    data: T


class PaginatedData(SchemaBase, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
