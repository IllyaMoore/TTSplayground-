# TranslateTTS - Ukrainian-English Translator with Speech

Веб-сервіс для перекладу тексту між українською та англійською мовами з озвучкою (TTS).

## Можливості

- **Переклад**: Українська ↔ Англійська через HuggingFace MarianMT
- **Озвучка (TTS)**: Якісний синтез мовлення через Microsoft Edge TTS
- **Freemium**: 10 безкоштовних перекладів і 10 озвучок на день
- **Сучасний UI**: React + Tailwind CSS

## Швидкий старт

### Windows (Рекомендовано)

1. **Запустіть backend** - подвійний клік на `start-backend.bat`
2. **Запустіть frontend** - подвійний клік на `start-frontend.bat`
3. **Відкрийте** http://localhost:5173

### Ручний запуск

#### Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

#### Frontend

```powershell
cd frontend
npm install
npm run dev
```

### Docker

```bash
# Переконайтесь, що Docker Desktop запущено!
docker-compose up -d

# Frontend: http://localhost
# Backend: http://localhost:8000
```

## Документація

- [API Documentation](docs/API.md) - Повний опис API endpoints
- [Setup Guide](docs/SETUP.md) - Детальна інструкція з налаштування

## Структура проекту

```
TTSservise/
├── backend/                     # FastAPI Backend
│   ├── app/
│   │   ├── main.py             # Точка входу
│   │   ├── config.py           # Налаштування
│   │   ├── database.py         # База даних
│   │   ├── models.py           # Моделі SQLAlchemy
│   │   ├── schemas.py          # Схеми Pydantic
│   │   ├── routers/            # API роутери
│   │   │   ├── translate.py    # /api/translate
│   │   │   ├── tts.py          # /api/tts
│   │   │   └── usage.py        # /api/usage
│   │   └── services/           # Бізнес-логіка
│   │       ├── translation.py  # MarianMT переклад
│   │       ├── tts.py          # Edge TTS
│   │       └── rate_limiter.py # Ліміти
│   ├── requirements.txt
│   └── .env.example
├── frontend/                    # React Frontend
│   ├── src/
│   │   ├── App.tsx             # Головний компонент
│   │   ├── api.ts              # API клієнт
│   │   └── index.css           # Стилі
│   └── package.json
├── docs/                        # Документація
│   ├── API.md
│   └── SETUP.md
├── start-backend.bat            # Запуск backend (Windows)
├── start-frontend.bat           # Запуск frontend (Windows)
├── docker-compose.yml
└── README.md
```

## API Endpoints

| Метод | Endpoint | Опис |
|-------|----------|------|
| POST | `/api/translate/` | Переклад тексту |
| POST | `/api/translate/speak` | Переклад + озвучка |
| POST | `/api/tts` | Тільки озвучка |
| GET | `/api/audio/{file}` | Отримати аудіо файл |
| GET | `/api/voices` | Список голосів |
| GET | `/api/usage/` | Статистика використання |
| GET | `/api/health` | Перевірка стану сервісу |

### Приклад запиту

```bash
curl -X POST http://localhost:8000/api/translate/ \
  -H "Content-Type: application/json" \
  -d '{"text": "Привіт!", "source_lang": "uk", "target_lang": "en"}'
```

**Відповідь:**
```json
{
  "original_text": "Привіт!",
  "translated_text": "Hi!",
  "source_lang": "uk",
  "target_lang": "en"
}
```

## Конфігурація

Файл `backend/.env`:

```env
APP_NAME=TranslateTTS
DEBUG=true
FREE_TRANSLATIONS_PER_DAY=10
FREE_TTS_PER_DAY=10
DATABASE_URL=sqlite+aiosqlite:///./translate_tts.db
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
```

## Технології

| Компонент | Технологія |
|-----------|------------|
| Backend Framework | FastAPI |
| Переклад | HuggingFace MarianMT |
| TTS | Microsoft Edge TTS |
| База даних | SQLite + SQLAlchemy |
| Frontend | React 18 + TypeScript |
| Стилі | Tailwind CSS |
| Збірка | Vite |

## Перший запуск

При першому запиті на переклад система завантажить моделі MarianMT з HuggingFace (~600MB). Це може зайняти 1-5 хвилин. Наступні запити будуть миттєвими.

## Ліцензія

MIT License
