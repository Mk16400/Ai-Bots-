@echo off
echo ========================================
echo  STARTING ALPHONIC-BOTS BACKEND SERVER
echo ========================================
echo.

echo Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)
echo Node.js found ✅

echo.
echo Checking backend directory...
cd /d D:\alphonic-bots\backend
if %errorlevel% neq 0 (
    echo ERROR: Backend directory not found
    pause
    exit /b 1
)
echo Backend directory found ✅

echo.
echo Installing dependencies (if needed)...
call npm install --silent

echo.
echo Starting backend server...
echo Server will run on: http://localhost:5000
echo Admin Login: 9999 / kljKDOOytr789
echo.
echo Press Ctrl+C to stop the server
echo ========================================
echo.

node server.js
