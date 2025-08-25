@echo off
echo ========================================
echo Starting Vosk WebRTC ASR Server
echo ========================================

REM Activate the virtual environment
call vosk-env\Scripts\activate.bat

REM Check if activation was successful
if errorlevel 1 (
    echo ERROR: Failed to activate virtual environment
    pause
    exit /b 1
)

echo Virtual environment activated successfully
echo.

REM Start the Vosk server
echo Starting Vosk WebRTC server on http://localhost:2700
echo Press Ctrl+C to stop the server
echo.

python asr_server_webrtc.py --host localhost --port 2700

echo.
echo Server stopped
pause
