# Alphonic Bots - Backend Startup and Test Bot Creation
# This script starts the backend server and creates a test bot for agent 8027

Write-Host "================================" -ForegroundColor Cyan
Write-Host "Alphonic Bots - Backend Startup" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Function to display colored messages
function Write-Success($message) { Write-Host "✅ $message" -ForegroundColor Green }
function Write-Error($message) { Write-Host "❌ $message" -ForegroundColor Red }
function Write-Warning($message) { Write-Host "⚠️  $message" -ForegroundColor Yellow }
function Write-Info($message) { Write-Host "📍 $message" -ForegroundColor Blue }
function Write-Fire($message) { Write-Host "🔥 $message" -ForegroundColor Magenta }

# Set locations
$backendDir = "D:\alphonic-bots\backend"
$rootDir = "D:\alphonic-bots"

# Change to backend directory
Set-Location $backendDir

# Check if Node.js is available
try {
    $nodeVersion = node --version
    Write-Success "Node.js detected: $nodeVersion"
}
catch {
    Write-Error "Node.js is not installed or not in PATH"
    Write-Host "Please install Node.js from https://nodejs.org/" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

# Check if package.json exists
if (-not (Test-Path "package.json")) {
    Write-Error "Backend package.json not found"
    Write-Host "Make sure you're in the correct directory: $backendDir" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Success "Backend directory confirmed"
Write-Host ""

# Install dependencies if node_modules doesn't exist
if (-not (Test-Path "node_modules")) {
    Write-Info "Installing backend dependencies..."
    try {
        npm install
        Write-Success "Dependencies installed"
    }
    catch {
        Write-Error "Failed to install dependencies"
        Read-Host "Press Enter to exit"
        exit 1
    }
    Write-Host ""
}

# Check if .env file exists
if (-not (Test-Path ".env")) {
    Write-Warning ".env file not found"
    Write-Info "Creating basic .env file..."
    
    $envContent = @"
NODE_ENV=development
PORT=5000
USE_MOCK_VICIDIAL=false
GOOGLE_CLOUD_PROJECT_ID=voicebotai-39243
TTS_VOICE=en-US-Standard-J
STT_LANGUAGE=en-US
AMI_DEBUG=false
"@
    
    Set-Content -Path ".env" -Value $envContent
    Write-Success "Basic .env file created"
    Write-Host ""
}

Write-Fire "Starting backend server in background..."
Write-Host ""

# Start the backend server in background
$serverProcess = Start-Process -FilePath "node" -ArgumentList "server.js" -RedirectStandardOutput "server_out.log" -RedirectStandardError "server_err.log" -PassThru -WindowStyle Hidden

# Wait for server to start
Write-Info "Waiting for backend server to initialize..."
Start-Sleep -Seconds 10

# Check if server is running
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5000/api/health" -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Success "Backend server is running on http://localhost:5000"
    } else {
        throw "Server returned status code: $($response.StatusCode)"
    }
}
catch {
    Write-Error "Backend server failed to start or health check failed"
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    
    if (Test-Path "server_out.log") {
        Write-Host "`nRecent server output:" -ForegroundColor Yellow
        Get-Content "server_out.log" -Tail 10
    }
    
    if (Test-Path "server_err.log") {
        Write-Host "`nRecent server errors:" -ForegroundColor Yellow
        Get-Content "server_err.log" -Tail 5
    }
    
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""

# Now run the bot creation script
Write-Info "Starting test bot creation and assignment..."
Write-Host ""

# Change back to root directory for the bot script
Set-Location $rootDir

# Run the bot creation script
try {
    node "create-test-bot-8027.js"
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Fire "SUCCESS! Test bot has been created and assigned to agent 8027"
        Write-Host ""
        
        Write-Host "📊 System Status:" -ForegroundColor Cyan
        Write-Success "   Backend server: Running in background"
        Write-Success "   Test bot: Created and active"
        Write-Success "   Agent 8027: Bot assigned and ready"
        Write-Success "   ViciDial integration: Ready for testing"
        Write-Host ""
        
        Write-Fire "YOUR BOT IS NOW LISTENING!"
        Write-Host ""
        
        Write-Host "📞 To test your bot:" -ForegroundColor Cyan
        Write-Host "   1. Open ViciDial agent interface"
        Write-Host "   2. Login as agent 8027"
        Write-Host "   3. Set status to available/ready"
        Write-Host "   4. Make a test call to agent 8027"
        Write-Host "   5. Bot will automatically speak to the caller"
        Write-Host ""
        
        Write-Host "💡 Test phrases to try:" -ForegroundColor Yellow
        Write-Host '   - "Hello" or "Hi"'
        Write-Host '   - "Audio test"'
        Write-Host '   - "What can you do"'
        Write-Host '   - "Transfer me"'
        Write-Host '   - "Goodbye"'
        Write-Host ""
        
        Write-Host "📋 Server Management:" -ForegroundColor Blue
        Write-Host "   - Backend server is running in background (PID: $($serverProcess.Id))"
        Write-Host "   - Check server_out.log for server logs"
        Write-Host "   - Check server_err.log for errors"
        Write-Host "   - Use Task Manager to stop the server if needed"
        Write-Host ""
        
    } else {
        Write-Error "Bot creation failed"
        Write-Host "Check the error messages above for troubleshooting" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "🔍 Common issues:" -ForegroundColor Yellow
        Write-Host "   - Backend server not responding"
        Write-Host "   - Network connectivity problems"
        Write-Host "   - Invalid configuration"
        Write-Host "   - Missing dependencies"
        Write-Host ""
    }
}
catch {
    Write-Error "Failed to run bot creation script: $($_.Exception.Message)"
}

Write-Host ""
Read-Host "Press Enter to exit"
