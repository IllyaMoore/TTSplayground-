# TranslateTTS API Documentation

Base URL: `http://localhost:8000`

## Overview

TranslateTTS provides REST API for text translation between Ukrainian and English with text-to-speech capabilities.

---

## Authentication

Currently, the API uses IP-based rate limiting without authentication. Each IP address gets:
- **10 translations per day** (configurable)
- **10 TTS generations per day** (configurable)

---

## Endpoints

### Health Check

#### `GET /`

Basic health check endpoint.

**Response:**
```json
{
  "service": "TranslateTTS",
  "status": "healthy",
  "version": "1.0.0"
}
```

#### `GET /api/health`

Detailed health check with service status.

**Response:**
```json
{
  "status": "healthy",
  "services": {
    "translation": "available",
    "tts": "available"
  }
}
```

---

### Translation

#### `POST /api/translate/`

Translate text between Ukrainian and English.

**Request Body:**
```json
{
  "text": "Привіт, як справи?",
  "source_lang": "uk",
  "target_lang": "en"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `text` | string | Yes | Text to translate (1-5000 chars) |
| `source_lang` | string | Yes | Source language: `uk` or `en` |
| `target_lang` | string | Yes | Target language: `uk` or `en` |

**Response (200):**
```json
{
  "original_text": "Привіт, як справи?",
  "translated_text": "Hello, how are you?",
  "source_lang": "uk",
  "target_lang": "en"
}
```

**Error Response (429 - Rate Limit):**
```json
{
  "detail": "Daily translation limit reached (10). Try again tomorrow or upgrade to premium."
}
```

---

#### `POST /api/translate/speak`

Translate text and generate speech audio for the translated text.

**Request Body:**
```json
{
  "text": "Hello, how are you?",
  "source_lang": "en",
  "target_lang": "uk"
}
```

**Response (200):**
```json
{
  "original_text": "Hello, how are you?",
  "translated_text": "Привіт, як справи?",
  "source_lang": "en",
  "target_lang": "uk",
  "audio_url": "/api/audio/abc123-def456.mp3"
}
```

> **Note:** This endpoint consumes both translation and TTS quotas.

---

### Text-to-Speech

#### `POST /api/tts`

Convert text to speech audio.

**Request Body:**
```json
{
  "text": "Доброго дня!",
  "lang": "uk"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `text` | string | Yes | Text to synthesize (1-5000 chars) |
| `lang` | string | Yes | Language: `uk` or `en` |

**Response (200):**
```json
{
  "audio_url": "/api/audio/abc123-def456.mp3",
  "text": "Доброго дня!",
  "lang": "uk"
}
```

---

#### `GET /api/audio/{filename}`

Retrieve generated audio file.

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `filename` | string | Audio file name from TTS response |

**Response:** Audio file (MP3, `audio/mpeg`)

**Error Response (404):**
```json
{
  "detail": "Audio file not found"
}
```

---

#### `GET /api/voices`

List available TTS voices.

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `lang` | string | No | Filter by language (`uk` or `en`) |

**Response (200):**
```json
{
  "voices": [
    {
      "Name": "Microsoft Server Speech Text to Speech Voice (uk-UA, PolinaNeural)",
      "ShortName": "uk-UA-PolinaNeural",
      "Gender": "Female",
      "Locale": "uk-UA"
    },
    {
      "Name": "Microsoft Server Speech Text to Speech Voice (uk-UA, OstapNeural)",
      "ShortName": "uk-UA-OstapNeural",
      "Gender": "Male",
      "Locale": "uk-UA"
    }
  ]
}
```

---

### Usage Statistics

#### `GET /api/usage/`

Get current usage statistics for the requesting IP.

**Response (200):**
```json
{
  "translations_used": 3,
  "translations_limit": 10,
  "tts_used": 5,
  "tts_limit": 10,
  "resets_in_hours": 8
}
```

---

## Error Codes

| Code | Description |
|------|-------------|
| `200` | Success |
| `400` | Bad request (invalid parameters) |
| `404` | Resource not found |
| `422` | Validation error |
| `429` | Rate limit exceeded |
| `500` | Internal server error |

---

## Rate Limiting

- Limits reset daily at **00:00 UTC**
- Rate limit headers are not included in responses (check `/api/usage/` instead)
- Exceeding limits returns `429 Too Many Requests`

---

## Examples

### cURL

**Translate text:**
```bash
curl -X POST http://localhost:8000/api/translate/ \
  -H "Content-Type: application/json" \
  -d '{"text": "Привіт", "source_lang": "uk", "target_lang": "en"}'
```

**Generate TTS:**
```bash
curl -X POST http://localhost:8000/api/tts \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello world", "lang": "en"}'
```

**Download audio:**
```bash
curl -O http://localhost:8000/api/audio/abc123.mp3
```

### Python

```python
import requests

# Translate
response = requests.post(
    "http://localhost:8000/api/translate/",
    json={
        "text": "Доброго ранку!",
        "source_lang": "uk",
        "target_lang": "en"
    }
)
print(response.json())

# Translate and speak
response = requests.post(
    "http://localhost:8000/api/translate/speak",
    json={
        "text": "Good morning!",
        "source_lang": "en",
        "target_lang": "uk"
    }
)
result = response.json()
print(f"Translation: {result['translated_text']}")
print(f"Audio: {result['audio_url']}")
```

### JavaScript

```javascript
// Translate
const response = await fetch('http://localhost:8000/api/translate/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'Слава Україні!',
    source_lang: 'uk',
    target_lang: 'en'
  })
});
const data = await response.json();
console.log(data.translated_text);
```

---

## Supported Languages

| Code | Language | TTS Voice |
|------|----------|-----------|
| `uk` | Ukrainian | uk-UA-PolinaNeural (female) |
| `en` | English | en-US-JennyNeural (female) |

---

## Notes

- Audio files are automatically cleaned up after 1 hour
- Maximum text length: 5000 characters
- Translation models are loaded on first request (may take 10-30 seconds)
