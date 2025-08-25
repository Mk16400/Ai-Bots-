@echo off
REM Quick Start Script for Complete Seamless Integration (Windows)
REM This script helps you get the Unified Bot Service running quickly

echo 🚀 Quick Start for Complete Seamless Integration
echo ================================================

REM Check if Node.js is installed
echo [INFO] Checking Node.js installation...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found. Please install Node.js 16 or higher.
    echo Visit: https://nodejs.org/
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
    echo [SUCCESS] Node.js found: %NODE_VERSION%
)

REM Check if npm is installed
echo [INFO] Checking npm installation...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] npm not found. Please install npm.
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
    echo [SUCCESS] npm found: %NPM_VERSION%
)

REM Install dependencies
echo [INFO] Installing Node.js dependencies...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
) else (
    echo [SUCCESS] Dependencies installed successfully
)

REM Check environment file
echo [INFO] Checking environment configuration...
if exist ".env" (
    echo [SUCCESS] .env file found
) else (
    echo [WARNING] .env file not found
    if exist ".env.example" (
        echo [INFO] Copying .env.example to .env
        copy ".env.example" ".env" >nul
        echo [WARNING] Please edit .env file with your configuration
    ) else (
        echo [ERROR] No .env.example file found. Please create .env file manually.
    )
)

REM Check Firebase credentials
echo [INFO] Checking Firebase configuration...
if exist "config\service-account-key.json" (
    echo [SUCCESS] Firebase credentials found
) else if exist "config\voicebotai-39243-8dc1643e3e21.json" (
    echo [SUCCESS] Firebase credentials found
) else (
    echo [WARNING] Firebase credentials not found
    echo [INFO] Please ensure you have one of these files:
    echo   - config\service-account-key.json
    echo   - config\voicebotai-39243-8dc1643e3e21.json
)

REM Check Vosk server
echo [INFO] Checking Vosk STT server...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARNING] Python not found - Vosk server cannot be started
) else (
    echo [SUCCESS] Python found - Vosk server can be started
    
    REM Check if Vosk models exist
    if exist "models" (
        echo [SUCCESS] Vosk models found
    ) else if exist "vosk-model-small-en-us-0.15" (
        echo [SUCCESS] Vosk models found
    ) else (
        echo [WARNING] Vosk models not found
        echo [INFO] To download Vosk models, run:
        echo   mkdir models
        echo   cd models
        echo   Download from: https://alphacephei.com/vosk/models
    )
)

REM Start Vosk server
echo [INFO] Starting Vosk STT server...
if exist "start-vosk-server.py" (
    echo [INFO] Starting Vosk server in background...
    start /B python start-vosk-server.py
    timeout /t 3 /nobreak >nul
    
    REM Check if Vosk is running on port 2700
    netstat -an | findstr ":2700" | findstr "LISTENING" >nul
    if %errorlevel% equ 0 (
        echo [SUCCESS] Vosk server started
    ) else (
        echo [WARNING] Vosk server may not have started properly
    )
) else (
    echo [WARNING] start-vosk-server.py not found
)

REM Start the main server
echo [INFO] Starting the main server...
if exist "server.js" (
    echo [INFO] Starting server in background...
    start /B node server.js
    timeout /t 3 /nobreak >nul
    
    REM Check if server is running on port 5000
    netstat -an | findstr ":5000" | findstr "LISTENING" >nul
    if %errorlevel% equ 0 (
        echo [SUCCESS] Server started
    ) else (
        echo [ERROR] Failed to start server
        pause
        exit /b 1
    )
) else (
    echo [ERROR] server.js not found
    pause
    exit /b 1
)

REM Show status
echo.
echo 📊 System Status
echo ================

REM Check server status
netstat -an | findstr ":5000" | findstr "LISTENING" >nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Port 5000: Active (Main server)
) else (
    echo [ERROR] Port 5000: Not active
)

REM Check Vosk status
netstat -an | findstr ":2700" | findstr "LISTENING" >nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Port 2700: Active (Vosk STT)
) else (
    echo [ERROR] Port 2700: Not active
)

echo.
echo [SUCCESS] Setup complete! Your bot integration is ready.
echo.
echo 🌐 API available at: http://localhost:5000
echo 📚 Documentation: COMPLETE_INTEGRATION_GUIDE.md
echo 🧪 Run tests: node test-complete-integration.js
echo 📊 Check status: netstat -an ^| findstr ":5000\|:2700"
echo.
echo Press any key to exit...
pause >nul
