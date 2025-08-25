@echo off
echo ================================
echo  Starting Alphonic Backend Only
echo ================================
echo.

cd /d "D:\alphonic-bots\backend"

:: Check Node.js
node --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ Node.js not found
    pause
    exit /b 1
)

:: Install dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install
)

:: Create basic .env if missing
if not exist ".env" (
    echo Creating .env...
    echo NODE_ENV=development > .env
    echo PORT=5000 >> .env
    echo USE_MOCK_VICIDIAL=false >> .env
    echo GOOGLE_CLOUD_PROJECT_ID=voicebotai-39243 >> .env
    echo TTS_VOICE=en-US-Standard-J >> .env
    echo STT_LANGUAGE=en-US >> .env
    echo AMI_DEBUG=false >> .env
)

echo 🚀 Starting backend server in background...
start "Alphonic-Backend" /MIN cmd /c "node server.js > server_out.log 2> server_err.log"

echo ⏳ Waiting 10 seconds for startup...
timeout /t 10 /nobreak > nul

echo.
echo ✅ Backend server should now be running on http://localhost:5000
echo ✅ Check server_out.log for server logs
echo ✅ Check server_err.log for errors
echo.
echo 🔥 Backend is running in background!
echo.
echo Now you can:
echo   1. Run the bot creation script: node create-test-bot-8027.js
echo   2. Or access the API at http://localhost:5000/api
echo.

pause
