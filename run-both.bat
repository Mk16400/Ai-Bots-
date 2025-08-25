@echo off
echo Starting Alphonic Bots Backend and Frontend...

:: Start backend in a new window
echo Starting backend server...
start "Alphonic Backend" cmd /k "cd /d D:\alphonic-bots\backend && npm start"

:: Wait a few seconds for backend to start
timeout /t 5 /nobreak

:: Start frontend in a new window
echo Starting frontend server...
start "Alphonic Frontend" cmd /k "cd /d D:\alphonic-bots\frontend && npm start"

echo Both services are starting...
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Press any key to exit...
pause
