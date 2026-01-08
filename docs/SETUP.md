# TranslateTTS - Setup Guide

## System Requirements

- **Python**: 3.10 or higher
- **Node.js**: 18 or higher
- **RAM**: Minimum 4GB (8GB recommended for translation models)
- **Disk**: ~2GB for models and dependencies

---

## Quick Start (Local Development)

### 1. Backend Setup

```powershell
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment (Windows)
.\venv\Scripts\activate

# Activate virtual environment (Linux/Mac)
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment configuration
copy .env.example .env

# Start the server
uvicorn app.main:app --reload --port 8000
```

The backend will be available at: `http://localhost:8000`

### 2. Frontend Setup

Open a new terminal:

```powershell
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will be available at: `http://localhost:5173`

---

## Configuration

### Backend Environment Variables

Edit `backend/.env`:

```env
# Application
APP_NAME=TranslateTTS
DEBUG=true

# Rate Limiting (Freemium)
FREE_TRANSLATIONS_PER_DAY=10    # Daily translation limit per IP
FREE_TTS_PER_DAY=10             # Daily TTS limit per IP

# Database
DATABASE_URL=sqlite+aiosqlite:///./translate_tts.db

# CORS (allowed frontend origins)
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
```

---

## Docker Setup

### Prerequisites

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)
2. Start Docker Desktop and wait for it to be ready

### Run with Docker Compose

```powershell
# From project root
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

**URLs:**
- Frontend: `http://localhost`
- Backend API: `http://localhost:8000`
- API Docs: `http://localhost:8000/docs`

---

## First Run Notes

### Model Download

On first translation request, the system downloads MarianMT models from HuggingFace:
- `Helsinki-NLP/opus-mt-uk-en` (~300MB)
- `Helsinki-NLP/opus-mt-en-uk` (~300MB)

This may take 1-5 minutes depending on internet speed. Subsequent requests are instant.

### Database

SQLite database is created automatically at `backend/translate_tts.db`.

### Audio Files

Generated audio files are stored in `backend/audio_files/` and cleaned up automatically after 1 hour.

---

## Development Commands

### Backend

```powershell
# Run with auto-reload
uvicorn app.main:app --reload --port 8000

# Run production server
uvicorn app.main:app --host 0.0.0.0 --port 8000

# View API documentation
# Open http://localhost:8000/docs (Swagger UI)
# Open http://localhost:8000/redoc (ReDoc)
```

### Frontend

```powershell
# Development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint
```

---

## Troubleshooting

### "Docker Desktop not running"

```
unable to get image: open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.
```

**Solution:** Start Docker Desktop application and wait for it to fully initialize.

### "Module not found" errors

```powershell
# Ensure virtual environment is activated
.\venv\Scripts\activate

# Reinstall dependencies
pip install -r requirements.txt
```

### Translation models not loading

```
OSError: Can't load tokenizer for 'Helsinki-NLP/opus-mt-uk-en'
```

**Solution:** Check internet connection. Models are downloaded from HuggingFace Hub.

### CORS errors in browser

Ensure `ALLOWED_ORIGINS` in `.env` includes your frontend URL:

```env
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
```

### Port already in use

```powershell
# Find process using port 8000
netstat -ano | findstr :8000

# Kill process by PID
taskkill /PID <PID> /F
```

---

## Project Structure

```
TTSservise/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py           # FastAPI app entry
│   │   ├── config.py         # Settings
│   │   ├── database.py       # DB setup
│   │   ├── models.py         # SQLAlchemy models
│   │   ├── schemas.py        # Pydantic schemas
│   │   ├── routers/          # API endpoints
│   │   │   ├── translate.py
│   │   │   ├── tts.py
│   │   │   └── usage.py
│   │   └── services/         # Business logic
│   │       ├── translation.py
│   │       ├── tts.py
│   │       └── rate_limiter.py
│   ├── audio_files/          # Generated audio (auto-created)
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx           # Main React component
│   │   ├── api.ts            # API client
│   │   ├── main.tsx          # Entry point
│   │   └── index.css         # Tailwind styles
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── Dockerfile
│   └── nginx.conf
├── docs/
│   ├── API.md                # API documentation
│   └── SETUP.md              # This file
├── docker-compose.yml
└── README.md
```

---

## Next Steps

1. Test the API: `http://localhost:8000/docs`
2. Open frontend: `http://localhost:5173`
3. Try translating: "Привіт, як справи?"
4. Check usage stats in the UI header
