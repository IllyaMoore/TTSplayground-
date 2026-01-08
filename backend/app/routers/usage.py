from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas import UsageResponse
from app.services.rate_limiter import get_rate_limiter, RateLimiter

router = APIRouter(prefix="/api/usage", tags=["usage"])


def get_client_ip(request: Request) -> str:
    """Extract client IP from request."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("/", response_model=UsageResponse)
async def get_usage(
    request: Request,
    db: AsyncSession = Depends(get_db),
    rate_limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Get current usage statistics for the client."""
    client_ip = get_client_ip(request)
    stats = await rate_limiter.get_full_usage_stats(db, client_ip)
    return UsageResponse(**stats)
