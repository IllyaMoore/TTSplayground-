import logging
from functools import lru_cache
from transformers import MarianMTModel, MarianTokenizer

logger = logging.getLogger(__name__)


class TranslationService:
    """Translation service using HuggingFace MarianMT models."""

    # Model mappings for Ukrainian <-> English
    MODEL_MAPPING = {
        ("uk", "en"): "Helsinki-NLP/opus-mt-uk-en",
        ("en", "uk"): "Helsinki-NLP/opus-mt-en-uk",
    }

    def __init__(self):
        self._models: dict = {}
        self._tokenizers: dict = {}

    def _get_model_key(self, source_lang: str, target_lang: str) -> str:
        return f"{source_lang}-{target_lang}"

    def _load_model(self, source_lang: str, target_lang: str):
        """Load model and tokenizer for a language pair."""
        key = self._get_model_key(source_lang, target_lang)

        if key in self._models:
            return self._models[key], self._tokenizers[key]

        model_name = self.MODEL_MAPPING.get((source_lang, target_lang))
        if not model_name:
            raise ValueError(f"Unsupported language pair: {source_lang} -> {target_lang}")

        logger.info(f"Loading translation model: {model_name}")

        tokenizer = MarianTokenizer.from_pretrained(model_name)
        model = MarianMTModel.from_pretrained(model_name)

        self._models[key] = model
        self._tokenizers[key] = tokenizer

        logger.info(f"Model loaded successfully: {model_name}")

        return model, tokenizer

    async def translate(
        self, text: str, source_lang: str, target_lang: str
    ) -> str:
        """Translate text from source language to target language."""
        if source_lang == target_lang:
            return text

        model, tokenizer = self._load_model(source_lang, target_lang)

        # Tokenize input
        inputs = tokenizer(text, return_tensors="pt", padding=True, truncation=True, max_length=512)

        # Generate translation
        translated = model.generate(**inputs)

        # Decode output
        translated_text = tokenizer.decode(translated[0], skip_special_tokens=True)

        return translated_text


@lru_cache()
def get_translation_service() -> TranslationService:
    """Get singleton instance of translation service."""
    return TranslationService()
