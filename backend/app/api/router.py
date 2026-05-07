from fastapi import APIRouter

from app.api.routes import users
from app.api.routes import auth, classification, images, segmentation


api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(images.router, prefix="/images", tags=["Images"])
api_router.include_router(classification.router, prefix="/images", tags=["Classification"])
api_router.include_router(segmentation.router, prefix="/images", tags=["Segmentation"])
