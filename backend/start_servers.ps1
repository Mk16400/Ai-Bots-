# Start both servers script
Write-Host "Starting Alphonic Bots Backend Services..." -ForegroundColor Green
Write-Host "=============================================" -ForegroundColor Cyan

# Start Vosk WebSocket server in background
Write-Host "Starting Vosk WebSocket Server..." -ForegroundColor Yellow
$voskJob = Start-Job -ScriptBlock {
    Set-Location "D:\alphonic-bots\backend"
    python vosk_websocket_server.py
}

# Wait a moment for Vosk server to start
Start-Sleep -Seconds 3

# Check if Vosk server started successfully
$voskOutput = Receive-Job -Job $voskJob -Keep
if ($voskOutput -match "Server running") {
    Write-Host "Vosk WebSocket Server started successfully on ws://localhost:2700" -ForegroundColor Green
} else {
    Write-Host "Vosk server may still be starting..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Starting Node.js Backend Server..." -ForegroundColor Yellow

# Start Node.js server in foreground
try {
    npm start
} catch {
    Write-Host "Error starting Node.js server: $_" -ForegroundColor Red
}

# Cleanup background job when script ends
Write-Host ""
Write-Host "Stopping background services..." -ForegroundColor Red
Stop-Job -Job $voskJob
Remove-Job -Job $voskJob
Write-Host "All services stopped." -ForegroundColor Green
