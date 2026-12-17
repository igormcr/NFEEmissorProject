from fastapi import APIRouter

from api.schemas.common import HealthResponse

router = APIRouter()


@router.get("/healthz", response_model=HealthResponse)
async def healthz():
    return HealthResponse()
