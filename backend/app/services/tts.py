import os
import uuid
import logging
import edge_tts
from pathlib import Path

logger = logging.getLogger(__name__)

# Directory for storing generated audio files
AUDIO_DIR = Path("audio_files")
AUDIO_DIR.mkdir(exist_ok=True)


class TTSService:
    """Text-to-Speech service using Microsoft Edge TTS (free)."""

    # Voice mappings for different languages
    VOICES = {
        "uk": [
            {"id": "uk-UA-PolinaNeural", "name": "Polina", "gender": "Female"},
            {"id": "uk-UA-OstapNeural", "name": "Ostap", "gender": "Male"},
        ],
        "en": [
            {"id": "en-US-JennyNeural", "name": "Jenny (US)", "gender": "Female"},
            {"id": "en-US-GuyNeural", "name": "Guy (US)", "gender": "Male"},
            {"id": "en-GB-SoniaNeural", "name": "Sonia (UK)", "gender": "Female"},
            {"id": "en-GB-RyanNeural", "name": "Ryan (UK)", "gender": "Male"},
            {"id": "en-AU-NatashaNeural", "name": "Natasha (AU)", "gender": "Female"},
        ],
    }

    # Default voices per language
    DEFAULT_VOICE = {
        "uk": "uk-UA-PolinaNeural",
        "en": "en-US-JennyNeural",
    }

    async def synthesize(
        self,
        text: str,
        lang: str,
        voice: str | None = None,
        rate: int = 0,
        pitch: int = 0,
        volume: int = 0,
    ) -> str:
        """
        Synthesize speech from text with customizable voice settings.

        Args:
            text: Text to synthesize
            lang: Language code ('uk' or 'en')
            voice: Voice ID (e.g., 'uk-UA-PolinaNeural')
            rate: Speech rate adjustment (-50 to +100 percent)
            pitch: Pitch adjustment (-50 to +50 Hz)
            volume: Volume adjustment (-50 to +50 percent)

        Returns:
            Path to generated audio file
        """
        # Select voice
        if voice is None:
            voice = self.DEFAULT_VOICE.get(lang)
            if not voice:
                raise ValueError(f"Unsupported language: {lang}")

        # Clamp values to valid ranges
        rate = max(-50, min(100, rate))
        pitch = max(-50, min(50, pitch))
        volume = max(-50, min(50, volume))

        # Format rate/pitch/volume strings for edge-tts
        rate_str = f"+{rate}%" if rate >= 0 else f"{rate}%"
        pitch_str = f"+{pitch}Hz" if pitch >= 0 else f"{pitch}Hz"
        volume_str = f"+{volume}%" if volume >= 0 else f"{volume}%"

        # Generate unique filename
        filename = f"{uuid.uuid4()}.mp3"
        filepath = AUDIO_DIR / filename

        logger.info(
            f"Generating TTS: voice={voice}, rate={rate_str}, pitch={pitch_str}, volume={volume_str}"
        )

        # Create TTS communicate object with settings
        communicate = edge_tts.Communicate(
            text,
            voice,
            rate=rate_str,
            pitch=pitch_str,
            volume=volume_str,
        )
        await communicate.save(str(filepath))

        logger.info(f"Audio saved to: {filepath}")

        return filename

    def get_voices_for_language(self, lang: str) -> list[dict]:
        """Get available voices for a specific language."""
        return self.VOICES.get(lang, [])

    async def get_available_voices(self, lang: str | None = None) -> list[dict]:
        """Get list of available voices."""
        voices = await edge_tts.list_voices()

        if lang:
            # Filter by language
            lang_prefix = {
                "uk": "uk-UA",
                "en": "en-",
            }.get(lang, lang)

            voices = [v for v in voices if v["ShortName"].startswith(lang_prefix)]

        return voices

    def cleanup_old_files(self, max_age_hours: int = 1):
        """Remove audio files older than max_age_hours."""
        import time

        current_time = time.time()
        max_age_seconds = max_age_hours * 3600

        for filepath in AUDIO_DIR.glob("*.mp3"):
            file_age = current_time - filepath.stat().st_mtime
            if file_age > max_age_seconds:
                filepath.unlink()
                logger.info(f"Cleaned up old audio file: {filepath}")


def get_tts_service() -> TTSService:
    """Get TTS service instance."""
    return TTSService()
