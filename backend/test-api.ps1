# Test the main API endpoint for bot assignment
Write-Host "🧪 Testing Bot Assignment API Endpoint..."
Write-Host ""

# Test data
$requestBody = @{
    agentId = "8029"
    campaign = "001"
    botConfig = @{
        name = "Frontend Test Bot for Agent 8029"
        description = "Testing bot created via API for agent 8029"
        script = "Hello! This is a test bot for agent 8029 created via the frontend API."
    }
} | ConvertTo-Json -Depth 3

Write-Host "📤 Sending request to create and assign bot to agent 8029..."
Write-Host "Request body: $requestBody"
Write-Host ""

try {
    $response = Invoke-RestMethod -Uri "http://localhost:3001/api/bot/create-and-assign" `
                                  -Method Post `
                                  -ContentType "application/json" `
                                  -Body $requestBody
    
    Write-Host "✅ SUCCESS! Bot created and assigned!"
    Write-Host "📊 Response details:"
    $response | ConvertTo-Json -Depth 3
    
    if ($response.success -and $response.botId) {
        $botId = $response.botId
        
        # Test status check
        Write-Host ""
        Write-Host "📊 Testing bot status check..."
        $statusResponse = Invoke-RestMethod -Uri "http://localhost:3001/api/bot/$botId/status" -Method Get
        Write-Host "Status response:"
        $statusResponse | ConvertTo-Json -Depth 3
        
        # Test stop
        Write-Host ""
        Write-Host "⏹️ Testing bot stop..."
        $stopResponse = Invoke-RestMethod -Uri "http://localhost:3001/api/bot/$botId/stop" -Method Post
        Write-Host "Stop response:"
        $stopResponse | ConvertTo-Json -Depth 3
    }
    
} catch {
    Write-Host "❌ ERROR: $($_.Exception.Message)"
    if ($_.Exception.Response) {
        Write-Host "Status Code: $($_.Exception.Response.StatusCode)"
    }
}

Write-Host ""
Write-Host "🎉 API testing completed!"
