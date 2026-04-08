from app.schemas.common import SchemaBase


class TokenPayload(SchemaBase):
    access_token: str
    token_type: str = "bearer"
