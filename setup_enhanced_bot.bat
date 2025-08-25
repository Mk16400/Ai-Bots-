@echo off
REM ENHANCED AUDIO BOT SYSTEM - QUICK SETUP SCRIPT
REM Run this script to set up and test the enhanced audio bot system

echo.
echo ========================================
echo  ENHANCED AUDIO BOT SYSTEM SETUP
echo ========================================
echo.

echo [1/5] Checking Node.js installation...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)
echo Node.js found ✅

echo.
echo [2/5] Installing required dependencies...
cd /d D:\alphonic-bots
npm install @google-cloud/text-to-speech @google-cloud/speech ws axios
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)
echo Dependencies installed ✅

echo.
echo [3/5] Checking environment configuration...
if not exist ".env" (
    echo WARNING: .env file not found. Please create one with the following:
    echo GOOGLE_APPLICATION_CREDENTIALS=./config/voicebotai-39243-8dc1643e3e21.json
    echo ASTERISK_AUDIO_FORMAT=8000_MONO_WAV
    echo VOSK_WEBSOCKET_URL=ws://localhost:2700
    echo VICIDIAL_CALL_MONITORING=true
    echo VICIDIAL_RECORD_AGENT_AUDIO=true
    echo.
) else (
    echo .env file found ✅
)

echo.
echo [4/5] Checking Google Cloud credentials...
if not exist "config\voicebotai-39243-8dc1643e3e21.json" (
    echo WARNING: Google Cloud credentials file not found
    echo Please ensure config\voicebotai-39243-8dc1643e3e21.json exists
) else (
    echo Google Cloud credentials found ✅
)

echo.
echo [5/5] Running comprehensive test suite...
echo This will test all components of the enhanced audio bot system...
echo.

node test_enhanced_bot_system.js

echo.
echo ========================================
echo  SETUP COMPLETE
echo ========================================
echo.
echo Next steps:
echo 1. Start your backend server: cd backend && npm start
echo 2. Start Vosk server: python start_vosk_server.py
echo 3. Test with a real call using the integration guide
echo.
echo For detailed instructions, see INTEGRATION_GUIDE.md
echo.
pause
