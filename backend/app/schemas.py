from pydantic import BaseModel, Field
from enum import Enum


class Language(str, Enum):
    UK = "uk"  # Ukrainian
    EN = "en"  # English


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000, description="Text to translate")
    source_lang: Language = Field(..., description="Source language")
    target_lang: Language = Field(..., description="Target language")


class TranslateResponse(BaseModel):
    original_text: str
    translated_text: str
    source_lang: str
    target_lang: str


class VoiceSettings(BaseModel):
    voice: str | None = Field(None, description="Voice ID (e.g., 'uk-UA-PolinaNeural')")
    rate: int = Field(0, ge=-50, le=100, description="Speech rate (-50 to +100%)")
    pitch: int = Field(0, ge=-50, le=50, description="Voice pitch (-50 to +50 Hz)")
    volume: int = Field(0, ge=-50, le=50, description="Volume (-50 to +50%)")


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000, description="Text to synthesize")
    lang: Language = Field(..., description="Language of the text")
    voice: str | None = Field(None, description="Voice ID")
    rate: int = Field(0, ge=-50, le=100, description="Speech rate (-50 to +100%)")
    pitch: int = Field(0, ge=-50, le=50, description="Voice pitch (-50 to +50 Hz)")
    volume: int = Field(0, ge=-50, le=50, description="Volume (-50 to +50%)")


class TTSResponse(BaseModel):
    audio_url: str
    text: str
    lang: str
    voice: str
    settings: dict


class VoiceInfo(BaseModel):
    id: str
    name: str
    gender: str


class VoicesResponse(BaseModel):
    voices: list[VoiceInfo]


class TranslateAndSpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000, description="Text to translate and speak")
    source_lang: Language = Field(..., description="Source language")
    target_lang: Language = Field(..., description="Target language")
    voice: str | None = Field(None, description="Voice ID for TTS")
    rate: int = Field(0, ge=-50, le=100, description="Speech rate")
    pitch: int = Field(0, ge=-50, le=50, description="Voice pitch")
    volume: int = Field(0, ge=-50, le=50, description="Volume")


class TranslateAndSpeakResponse(BaseModel):
    original_text: str
    translated_text: str
    source_lang: str
    target_lang: str
    audio_url: str
    voice: str
    settings: dict


class UsageResponse(BaseModel):
    translations_used: int
    translations_limit: int
    tts_used: int
    tts_limit: int
    resets_in_hours: int


class ErrorResponse(BaseModel):
    detail: str
