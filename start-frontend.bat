@echo off
echo ========================================
echo   TranslateTTS - Frontend Starter
echo ========================================
echo.

cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo Installing dependencies...
    npm install
    echo.
)

echo ========================================
echo   Starting Frontend Server
echo   URL: http://localhost:5173
echo ========================================
echo.

npm run dev
