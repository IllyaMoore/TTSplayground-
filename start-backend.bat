@echo off
echo ========================================
echo   TranslateTTS - Backend Starter
echo ========================================
echo.

cd /d "%~dp0backend"

if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
    echo.
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo.
echo Upgrading pip...
python -m pip install --upgrade pip -q

echo.
echo Installing dependencies (this may take a few minutes)...
pip install -r requirements.txt

if not exist ".env" (
    echo.
    echo Creating .env from template...
    copy .env.example .env
)

echo.
echo ========================================
echo   Starting Backend Server
echo   API: http://localhost:8000
echo   Docs: http://localhost:8000/docs
echo ========================================
echo.

uvicorn app.main:app --reload --port 8000
