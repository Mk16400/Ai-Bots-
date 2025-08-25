# Customer Communication System

## Overview

I've created a comprehensive backend system that allows your bot to speak to customers while you can monitor and listen to conversations in real-time through your frontend dashboard.

## 🚀 What I've Built For You

### 1. **Customer Communication Service**
- **Location**: `backend/services/customerCommunicationService.js`
- **WebSocket Server**: Runs on port 8765 (configurable)
- **Features**:
  - Real-time bot-customer conversations
  - Speech-to-Text (STT) integration
  - Text-to-Speech (TTS) integration
  - Session management
  - Live monitoring capabilities

### 2. **API Routes**
- **Location**: `backend/routes/customerComm.js`
- **Endpoints**:
  - `GET /api/customer-comm/sessions` - Get all active sessions
  - `GET /api/customer-comm/sessions/:id` - Get specific session details
  - `POST /api/customer-comm/sessions/:id/message` - Send manual bot message
  - `POST /api/customer-comm/sessions/:id/transfer` - Transfer to human agent
  - `DELETE /api/customer-comm/sessions/:id` - End session
  - `GET /api/customer-comm/statistics` - Get system statistics
  - `POST /api/customer-comm/simulate-customer` - Create test customer session

### 3. **Frontend Monitoring Dashboard**
- **Location**: `frontend/src/components/LiveMonitoringDashboard.vue`
- **Features**:
  - Live session monitoring
  - Real-time conversation viewing
  - Manual bot response controls
  - Session transfer capabilities
  - Statistics dashboard

### 4. **Test Interface**
- **Location**: `frontend/public/test-customer.html`
- **Purpose**: Simulate customer conversations for testing

## 🛠️ How to Set Up and Use

### Step 1: Start the Enhanced Backend
```bash
# Use the provided startup script
./start-enhanced-backend.bat

# Or manually:
cd backend
npm install
set COMMUNICATION_WS_PORT=8765
node server.js
```

### Step 2: Access the System
- **Backend API**: http://localhost:5000
- **Customer WebSocket**: ws://localhost:8765
- **Test Customer Interface**: http://localhost:3000/test-customer.html
- **Health Check**: http://localhost:5000/api/customer-comm/health

### Step 3: Integrate the Monitoring Dashboard

Add the LiveMonitoringDashboard component to your Vue.js frontend:

```vue
<template>
  <div>
    <LiveMonitoringDashboard />
  </div>
</template>

<script>
import LiveMonitoringDashboard from '@/components/LiveMonitoringDashboard.vue'

export default {
  components: {
    LiveMonitoringDashboard
  }
}
</script>
```

## 🎯 How It Works

### For Bot-Customer Communication:
1. **Customer Connection**: Customers connect via WebSocket with `?type=customer`
2. **Session Creation**: System creates a unique session for each customer
3. **Bot Greeting**: Bot automatically sends a greeting message with TTS audio
4. **Conversation Flow**: 
   - Customer speaks/types → STT → Intent detection → Bot response → TTS → Audio playback
   - All messages are logged and broadcast to frontend monitors

### For Frontend Monitoring:
1. **Monitor Connection**: Frontend connects via WebSocket with `?type=frontend`
2. **Live Updates**: Real-time session updates, new messages, and statistics
3. **Manual Control**: Send manual bot responses or transfer sessions
4. **Session Management**: End sessions, view conversation history

## 🔧 Configuration Options

### Environment Variables
```bash
COMMUNICATION_WS_PORT=8765          # WebSocket server port
VUE_APP_COMMUNICATION_WS_PORT=8765  # Frontend WebSocket port
NODE_ENV=development                # Environment mode
```

### Bot Personality Configuration
The bot's personality and responses are configurable in the service:
- Greeting messages
- Product information responses  
- Pricing responses
- Transfer handling
- Objection handling
- Intent detection keywords

## 📊 Features

### Real-time Monitoring Dashboard:
- ✅ **Live Session List**: View all active customer conversations
- ✅ **Conversation Viewer**: See messages in real-time
- ✅ **Manual Override**: Send manual bot responses
- ✅ **Transfer Control**: Transfer sessions to human agents
- ✅ **Statistics**: Track session counts, transfers, interactions
- ✅ **Audio Support**: Play bot audio responses
- ✅ **Connection Status**: Monitor WebSocket connection health

### Customer Communication:
- ✅ **Multi-channel Support**: Text and audio messages
- ✅ **Intent Detection**: Automatic customer intent recognition
- ✅ **Smart Responses**: Context-aware bot responses
- ✅ **Voice Synthesis**: High-quality TTS audio generation
- ✅ **Session Persistence**: Maintain conversation context
- ✅ **Transfer Capability**: Seamless handoff to human agents

## 🧪 Testing

### Test Customer Conversations:
1. Open `http://localhost:3000/test-customer.html`
2. Click "Connect to Bot"
3. Use quick buttons or type custom messages
4. Monitor the conversation in your dashboard

### Create Test Sessions via API:
```bash
curl -X POST http://localhost:5000/api/customer-comm/simulate-customer \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Customer",
    "phone": "+1234567890", 
    "message": "Hello, I need help"
  }'
```

## 🎛️ API Usage Examples

### Get Active Sessions:
```javascript
const response = await fetch('/api/customer-comm/sessions');
const data = await response.json();
console.log('Active sessions:', data.sessions);
```

### Send Manual Bot Message:
```javascript
const response = await fetch(`/api/customer-comm/sessions/${sessionId}/message`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: "I understand your concern. Let me help you with that.",
    intent: "manual"
  })
});
```

### Transfer Session to Human:
```javascript
const response = await fetch(`/api/customer-comm/sessions/${sessionId}/transfer`, {
  method: 'POST'
});
```

## 🔍 Monitoring and Analytics

The system provides comprehensive monitoring:
- **Session Statistics**: Total, active, transferred sessions
- **Performance Metrics**: Average interactions per session
- **Real-time Updates**: Live session and conversation updates
- **Connection Health**: WebSocket connection status monitoring

## 🛡️ Security Considerations

- WebSocket connections use basic verification (enhance as needed)
- Sessions are isolated with unique IDs
- Manual response capabilities for human oversight
- Configurable transfer thresholds and keywords

## 🔧 Customization

### Adding New Intents:
Modify the `detectIntent()` method in `customerCommunicationService.js`:
```javascript
const intents = {
  // Existing intents...
  new_intent: ['keyword1', 'keyword2', 'phrase'],
};
```

### Custom Bot Responses:
Update the `botResponses` object with new response templates:
```javascript
this.botResponses = {
  // Existing responses...
  new_intent: [
    "Response option 1",
    "Response option 2"
  ]
};
```

## 📋 Next Steps

1. **Start the backend** using the provided script
2. **Test the customer interface** to ensure WebSocket connectivity
3. **Integrate the monitoring dashboard** into your frontend
4. **Customize bot responses** for your specific use case
5. **Configure TTS/STT services** for production use

## 🆘 Troubleshooting

### WebSocket Connection Issues:
- Check if port 8765 is available
- Verify CORS settings for your domain
- Check browser console for connection errors

### TTS/STT Not Working:
- Ensure Google Cloud credentials are configured
- Check that required npm packages are installed
- Verify API keys and service configurations

### Frontend Not Receiving Updates:
- Confirm WebSocket connection with `?type=frontend`
- Check browser network tab for WebSocket status
- Verify component is properly mounted

## 🎉 You're Ready!

Your bot can now speak to customers while you monitor everything in real-time through your frontend dashboard. The system handles the complete conversation flow from initial greeting to potential transfer to human agents.

<citations>
<document>
    <document_type>WARP_DRIVE_NOTEBOOK</document_type>
    <document_id>IhxOCpwPgyeLgFRKoBaUdv</document_id>
</document>
<document>
    <document_type>WARP_DRIVE_NOTEBOOK</document_type>
    <document_id>934wlLY9cw6IefHRrs18tZ</document_id>
</document>
<document>
    <document_type>WARP_DRIVE_NOTEBOOK</document_type>
    <document_id>SP3l8YOty6aYZKFDlMzWoI</document_id>
</document>
</citations>
