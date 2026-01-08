from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas import TTSRequest, TTSResponse, VoicesResponse, VoiceInfo
from app.services.tts import get_tts_service, TTSService, AUDIO_DIR
from app.services.rate_limiter import get_rate_limiter, RateLimiter

router = APIRouter(prefix="/api", tags=["tts"])


def get_client_ip(request: Request) -> str:
    """Extract client IP from request."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/tts", response_model=TTSResponse)
async def text_to_speech(
    request: Request,
    data: TTSRequest,
    db: AsyncSession = Depends(get_db),
    tts_service: TTSService = Depends(get_tts_service),
    rate_limiter: RateLimiter = Depends(get_rate_limiter),
):
    """Convert text to speech audio with customizable voice settings."""
    client_ip = get_client_ip(request)

    # Check rate limit
    is_allowed, current_usage, limit = await rate_limiter.check_limit(
        db, client_ip, "tts"
    )
    if not is_allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Daily TTS limit reached ({limit}). Try again tomorrow or upgrade to premium.",
        )

    # Determine voice to use
    voice = data.voice or tts_service.DEFAULT_VOICE.get(data.lang.value)

    # Generate TTS with settings
    try:
        audio_filename = await tts_service.synthesize(
            text=data.text,
            lang=data.lang.value,
            voice=voice,
            rate=data.rate,
            pitch=data.pitch,
            volume=data.volume,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {str(e)}")

    # Record usage
    await rate_limiter.record_usage(db, client_ip, "tts")

    return TTSResponse(
        audio_url=f"/api/audio/{audio_filename}",
        text=data.text,
        lang=data.lang.value,
        voice=voice,
        settings={
            "rate": data.rate,
            "pitch": data.pitch,
            "volume": data.volume,
        },
    )


@router.get("/audio/{filename}")
async def get_audio(filename: str):
    """Serve generated audio file."""
    # Validate filename (prevent path traversal)
    if ".." in filename or "/" in filename or "\\" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    filepath = AUDIO_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Audio file not found")

    return FileResponse(
        filepath,
        media_type="audio/mpeg",
        filename=filename,
    )


@router.get("/voices/{lang}", response_model=VoicesResponse)
async def get_voices_for_language(
    lang: str,
    tts_service: TTSService = Depends(get_tts_service),
):
    """Get available voices for a specific language."""
    voices = tts_service.get_voices_for_language(lang)
    return VoicesResponse(
        voices=[VoiceInfo(**v) for v in voices]
    )


@router.get("/voices")
async def list_all_voices(
    tts_service: TTSService = Depends(get_tts_service),
):
    """List all available TTS voices grouped by language."""
    return {
        "voices": tts_service.VOICES,
        "defaults": tts_service.DEFAULT_VOICE,
    }
