from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    app_name: str = "TranslateTTS"
    debug: bool = True

    # Rate Limiting (Freemium)
    free_translations_per_day: int = 10
    free_tts_per_day: int = 10

    # OpenAI API (optional)
    openai_api_key: str | None = None

    # Database
    database_url: str = "sqlite+aiosqlite:///./translate_tts.db"

    # CORS
    allowed_origins: str = "http://localhost:3000,http://localhost:5173"

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
