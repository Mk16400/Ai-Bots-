@echo off
echo ========================================
echo  FIXED BACKEND STARTUP FOR LOGIN
echo ========================================
echo.
echo Setting up environment variables...

REM Set environment variables directly
set GOOGLE_APPLICATION_CREDENTIALS=./config/voicebotai-39243-8dc1643e3e21.json
set ASTERISK_AUDIO_FORMAT=8000_MONO_WAV
set VOSK_WEBSOCKET_URL=ws://localhost:2700
set VICIDIAL_CALL_MONITORING=true
set VICIDIAL_RECORD_AGENT_AUDIO=true
set USE_MOCK_VICIDIAL=false
set USE_MOCK_GOOGLE_CLOUD=false
set NODE_ENV=development
set PORT=5000
set HOST=localhost
set JWT_SECRET=alphonic-bots-jwt-secret-2024-secure-key
set LOG_LEVEL=info
set AMI_DEBUG=false

REM Critical login credentials
set VICIDIAL_ADMIN_USER=9999
set VICIDIAL_ADMIN_PASSWORD=kljKDOOytr789
set VICIDIAL_AGENT_PASSWORD=hello123

echo Environment variables set ✅
echo.
echo Admin Login Credentials:
echo   Username: %VICIDIAL_ADMIN_USER%
echo   Password: %VICIDIAL_ADMIN_PASSWORD%
echo.

cd /d D:\alphonic-bots\backend

echo Starting backend server on http://localhost:5000...
echo ========================================
node server.js
