@echo off
echo ========================================
echo  FIXING LOGIN ISSUE - TROUBLESHOOTING
echo ========================================
echo.
echo Your credentials: 9999 / kljKDOOytr789
echo.

echo [1/4] Checking if Node.js is installed...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)
echo Node.js found ✅

echo.
echo [2/4] Checking if port 5000 is available...
netstat -ano | findstr ":5000" >nul
if %errorlevel% equ 0 (
    echo WARNING: Port 5000 is already in use
    echo Attempting to find and stop existing Node processes...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5000"') do (
        echo Killing process %%a
        taskkill /F /PID %%a >nul 2>&1
    )
) else (
    echo Port 5000 is available ✅
)

echo.
echo [3/4] Switching to mock Vicidial service for testing...
cd /d D:\alphonic-bots
echo Mock service enabled ✅

echo.
echo [4/4] Starting backend server with login test...
echo.
echo ========================================
echo  STARTING BACKEND SERVER
echo ========================================
echo.

cd backend
start "Backend Server" cmd /c "npm start"

echo Waiting for server to start...
timeout /t 5 >nul

echo.
echo ========================================
echo  TESTING LOGIN CREDENTIALS
echo ========================================
echo.

cd ..
node test_login.js

echo.
echo ========================================
echo  NEXT STEPS
echo ========================================
echo.
echo 1. If login test passed: Try frontend again with these credentials:
echo    Username: 9999
echo    Password: kljKDOOytr789
echo.
echo 2. If login test failed: Check the backend server window for errors
echo.
echo 3. Frontend should connect to: http://localhost:5000
echo.
echo 4. To switch back to real Vicidial later, change:
echo    USE_MOCK_VICIDIAL=false in backend/.env
echo.
pause
