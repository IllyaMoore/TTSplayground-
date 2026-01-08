from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas import (
    TranslateRequest,
    TranslateResponse,
    TranslateAndSpeakRequest,
    TranslateAndSpeakResponse,
)
from app.services.translation import get_translation_service, TranslationService
from app.services.tts import get_tts_service, TTSService
from app.services.rate_limiter import get_rate_limiter, RateLimiter

router = APIRouter(prefix="/api/translate", tags=["translation"])


def get_client_ip(request: Request) -> str:
    """Extract client IP from request."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/", response_model=TranslateResponse)
async def translate_text(
    request: Request,
    data: TranslateRequest,
    db: AsyncSession = Depends(get_db),
    translation_service: TranslationService = Depends(get_translation_service),
    rate_limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Translate text between Ukrainian and English."""
    client_ip = get_client_ip(request)

    # Check rate limit
    is_allowed, current_usage, limit = await rate_limiter.check_limit(
        db, client_ip, "translation"
    )
    if not is_allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Daily translation limit reached ({limit}). Try again tomorrow or upgrade to premium.",
        )

    # Perform translation
    try:
        translated_text = await translation_service.translate(
            data.text, data.source_lang.value, data.target_lang.value
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Translation failed: {str(e)}")

    # Record usage
    await rate_limiter.record_usage(db, client_ip, "translation")

    return TranslateResponse(
        original_text=data.text,
        translated_text=translated_text,
        source_lang=data.source_lang.value,
        target_lang=data.target_lang.value,
    )


@router.post("/speak", response_model=TranslateAndSpeakResponse)
async def translate_and_speak(
    request: Request,
    data: TranslateAndSpeakRequest,
    db: AsyncSession = Depends(get_db),
    translation_service: TranslationService = Depends(get_translation_service),
    tts_service: TTSService = Depends(get_tts_service),
    rate_limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Translate text and generate speech audio."""
    client_ip = get_client_ip(request)

    # Check rate limits for both services
    trans_allowed, trans_usage, trans_limit = await rate_limiter.check_limit(
        db, client_ip, "translation"
    )
    tts_allowed, tts_usage, tts_limit = await rate_limiter.check_limit(
        db, client_ip, "tts"
    )

    if not trans_allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Daily translation limit reached ({trans_limit}).",
        )
    if not tts_allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Daily TTS limit reached ({tts_limit}).",
        )

    # Perform translation
    try:
        translated_text = await translation_service.translate(
            data.text, data.source_lang.value, data.target_lang.value
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Translation failed: {str(e)}")

    # Determine voice to use
    voice = data.voice or tts_service.DEFAULT_VOICE.get(data.target_lang.value)

    # Generate TTS for translated text with settings
    try:
        audio_filename = await tts_service.synthesize(
            text=translated_text,
            lang=data.target_lang.value,
            voice=voice,
            rate=data.rate,
            pitch=data.pitch,
            volume=data.volume,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {str(e)}")

    # Record usage for both services
    await rate_limiter.record_usage(db, client_ip, "translation")
    await rate_limiter.record_usage(db, client_ip, "tts")

    return TranslateAndSpeakResponse(
        original_text=data.text,
        translated_text=translated_text,
        source_lang=data.source_lang.value,
        target_lang=data.target_lang.value,
        audio_url=f"/api/audio/{audio_filename}",
        voice=voice,
        settings={
            "rate": data.rate,
            "pitch": data.pitch,
            "volume": data.volume,
        },
    )
