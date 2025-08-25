@echo off
echo ====================================
echo Starting Alphonic Bots Enhanced Backend
echo ====================================

REM Set environment variables for customer communication
set COMMUNICATION_WS_PORT=8765
set NODE_ENV=development
set USE_MOCK_VICIDIAL=true
set USE_MOCK_GOOGLE_CLOUD=false

echo Setting up environment...
echo - Communication WebSocket port: %COMMUNICATION_WS_PORT%
echo - Environment: %NODE_ENV%
echo - Mock Vicidial: %USE_MOCK_VICIDIAL%
echo - Mock Google Cloud: %USE_MOCK_GOOGLE_CLOUD%

REM Navigate to backend directory
cd /d "%~dp0\backend"

echo.
echo Checking dependencies...
if not exist node_modules (
    echo Installing dependencies...
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
)

echo.
echo Starting backend server...
echo ====================================
echo Backend API: http://localhost:5000
echo Customer Communication WebSocket: ws://localhost:8765
echo Live Monitoring Dashboard API: http://localhost:5000/api/customer-comm
echo Health Check: http://localhost:5000/api/health
echo ====================================
echo.

REM Start the server
node server.js

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Server failed to start
    echo Check the logs above for details
    pause
    exit /b 1
)

pause
