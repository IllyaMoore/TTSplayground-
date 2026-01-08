from datetime import datetime, timedelta
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import UsageRecord
from app.config import get_settings

settings = get_settings()


class RateLimiter:
    """Freemium rate limiter based on IP address."""

    async def get_usage_count(
        self, db: AsyncSession, client_ip: str, action_type: str
    ) -> int:
        """Get usage count for today."""
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

        result = await db.execute(
            select(func.count(UsageRecord.id)).where(
                and_(
                    UsageRecord.client_ip == client_ip,
                    UsageRecord.action_type == action_type,
                    UsageRecord.created_at >= today_start,
                )
            )
        )
        return result.scalar() or 0

    async def check_limit(
        self, db: AsyncSession, client_ip: str, action_type: str
    ) -> tuple[bool, int, int]:
        """
        Check if user is within rate limit.

        Returns:
            Tuple of (is_allowed, current_usage, limit)
        """
        current_usage = await self.get_usage_count(db, client_ip, action_type)

        if action_type == "translation":
            limit = settings.free_translations_per_day
        elif action_type == "tts":
            limit = settings.free_tts_per_day
        else:
            limit = 10  # Default limit

        # If limit is 0, allow unlimited usage
        if limit == 0:
            return True, current_usage, 0

        is_allowed = current_usage < limit
        return is_allowed, current_usage, limit

    async def record_usage(
        self, db: AsyncSession, client_ip: str, action_type: str
    ):
        """Record a usage event."""
        record = UsageRecord(
            client_ip=client_ip,
            action_type=action_type,
        )
        db.add(record)
        await db.commit()

    async def get_full_usage_stats(
        self, db: AsyncSession, client_ip: str
    ) -> dict:
        """Get full usage statistics for a client."""
        translation_count = await self.get_usage_count(db, client_ip, "translation")
        tts_count = await self.get_usage_count(db, client_ip, "tts")

        # Calculate hours until reset (midnight UTC)
        now = datetime.utcnow()
        tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        hours_until_reset = int((tomorrow - now).total_seconds() / 3600)

        return {
            "translations_used": translation_count,
            "translations_limit": settings.free_translations_per_day,
            "tts_used": tts_count,
            "tts_limit": settings.free_tts_per_day,
            "resets_in_hours": hours_until_reset,
        }


def get_rate_limiter() -> RateLimiter:
    """Get rate limiter instance."""
    return RateLimiter()
