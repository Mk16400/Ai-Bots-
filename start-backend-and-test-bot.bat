@echo off
echo ================================
echo Alphonic Bots - Backend Startup
echo ================================
echo.

:: Change to the correct directory
cd /d "D:\alphonic-bots\backend"

:: Check if Node.js is available
node --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js detected
echo.

:: Check if package.json exists
if not exist "package.json" (
    echo ❌ Backend package.json not found
    echo Make sure you're in the correct directory: D:\alphonic-bots\backend
    pause
    exit /b 1
)

echo ✅ Backend directory confirmed
echo.

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules" (
    echo 📦 Installing backend dependencies...
    npm install
    if %ERRORLEVEL% neq 0 (
        echo ❌ Failed to install dependencies
        pause
        exit /b 1
    )
    echo ✅ Dependencies installed
    echo.
)

:: Check if .env file exists
if not exist ".env" (
    echo ⚠️  .env file not found
    echo Creating basic .env file...
    echo NODE_ENV=development > .env
    echo PORT=5000 >> .env
    echo USE_MOCK_VICIDIAL=false >> .env
    echo GOOGLE_CLOUD_PROJECT_ID=voicebotai-39243 >> .env
    echo TTS_VOICE=en-US-Standard-J >> .env
    echo STT_LANGUAGE=en-US >> .env
    echo AMI_DEBUG=false >> .env
    echo ✅ Basic .env file created
    echo.
)

echo 🚀 Starting backend server in background...
echo.

:: Start the backend server in background
start "Alphonic-Backend" /MIN cmd /c "node server.js > server_out.log 2> server_err.log"

:: Wait for server to start
echo ⏳ Waiting for backend server to initialize...
timeout /t 10 /nobreak > nul

:: Check if server is running
powershell -Command "try { $response = Invoke-WebRequest -Uri 'http://localhost:5000/api/health' -UseBasicParsing -TimeoutSec 5; if ($response.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %ERRORLEVEL% equ 0 (
    echo ✅ Backend server is running on http://localhost:5000
    echo.
) else (
    echo ❌ Backend server failed to start or health check failed
    echo Check server_out.log and server_err.log for errors
    echo.
    echo Recent server output:
    type server_out.log 2>nul | findstr /C:"[" | tail -10
    echo.
    echo Recent server errors:
    type server_err.log 2>nul | tail -5
    pause
    exit /b 1
)

:: Now run the bot creation script
echo 🤖 Starting test bot creation and assignment...
echo.

:: Change back to root directory for the bot script
cd /d "D:\alphonic-bots"

:: Run the bot creation script
node create-test-bot-8027.js

if %ERRORLEVEL% equ 0 (
    echo.
    echo 🎉 SUCCESS! Test bot has been created and assigned to agent 8027
    echo.
    echo 📊 System Status:
    echo    ✅ Backend server: Running in background
    echo    ✅ Test bot: Created and active
    echo    ✅ Agent 8027: Bot assigned and ready
    echo    ✅ ViciDial integration: Ready for testing
    echo.
    echo 🔥 YOUR BOT IS NOW LISTENING!
    echo.
    echo 📞 To test your bot:
    echo    1. Open ViciDial agent interface
    echo    2. Login as agent 8027
    echo    3. Set status to available/ready
    echo    4. Make a test call to agent 8027
    echo    5. Bot will automatically speak to the caller
    echo.
    echo 💡 Test phrases to try:
    echo    - "Hello" or "Hi"
    echo    - "Audio test"
    echo    - "What can you do"
    echo    - "Transfer me"
    echo    - "Goodbye"
    echo.
    echo 📋 Server Management:
    echo    - Backend server is running in background
    echo    - Check server_out.log for server logs
    echo    - Check server_err.log for errors
    echo    - Use Task Manager to stop the server if needed
    echo.
) else (
    echo.
    echo ❌ Bot creation failed
    echo Check the error messages above for troubleshooting
    echo.
    echo 🔍 Common issues:
    echo    - Backend server not responding
    echo    - Network connectivity problems
    echo    - Invalid configuration
    echo    - Missing dependencies
    echo.
)

echo.
echo Press any key to exit...
pause >nul
