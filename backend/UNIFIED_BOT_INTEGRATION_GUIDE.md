# 🚀 Unified Bot Service Integration Guide

## Overview
The Unified Bot Service is a complete solution that integrates TTS generation, audio playback, and live Vicidial call management. This service fixes the core issues preventing bots from speaking in live calls.

## 🔧 What Was Fixed

### 1. **Audio Pipeline Disconnection**
- **Before**: TTS generated audio files but they weren't injected into live calls
- **After**: Complete integration from TTS → Audio Injection → Live Call Playback

### 2. **Service Coordination**
- **Before**: Multiple bot services existed but didn't work together
- **After**: Single unified service that coordinates all bot operations

### 3. **Live Call Integration**
- **Before**: Bot services couldn't connect to active Vicidial channels
- **After**: Direct integration with live call audio streams

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Vicidial      │    │   Unified Bot    │    │   TTS Service   │
│   Live Call     │◄──►│   Service        │◄──►│   (LINEAR16)    │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌──────────────────┐
                       │ Audio Bridge     │
                       │ Service          │
                       └──────────────────┘
```

## 📡 API Endpoints

### 1. **Start Bot Session**
```bash
POST /api/bot-integration/start-session
```

**Request Body:**
```json
{
  "callInfo": {
    "channel": "SIP/8001-00000001",
    "callId": "call_12345",
    "customerNumber": "+1234567890"
  },
  "botId": "bot_001",
  "agentId": "8001"
}
```

**Response:**
```json
{
  "success": true,
  "sessionId": "bot_1703123456789_abc123def",
  "callInfo": { ... },
  "botConfig": {
    "botId": "bot_001",
    "voice": "en-US-Standard-A",
    "welcomeMessage": "Hello! How can I help you?"
  }
}
```

### 2. **Play Bot Message**
```bash
POST /api/bot-integration/play-message
```

**Request Body:**
```json
{
  "sessionId": "bot_1703123456789_abc123def",
  "message": "Thank you for calling our support line.",
  "voice": "en-US-Standard-A"
}
```

### 3. **Handle Customer Response**
```bash
POST /api/bot-integration/handle-response
```

**Request Body:**
```json
{
  "sessionId": "bot_1703123456789_abc123def",
  "customerText": "I need help with my account"
}
```

### 4. **Get Session Status**
```bash
GET /api/bot-integration/session/{sessionId}
```

### 5. **End Bot Session**
```bash
DELETE /api/bot-integration/session/{sessionId}
```

### 6. **Test Audio**
```bash
POST /api/bot-integration/test-audio
```

**Request Body:**
```json
{
  "message": "This is a test message to verify audio generation and playback.",
  "voice": "en-US-Standard-A"
}
```

## 🎯 Usage Examples

### Example 1: Complete Bot Call Flow

```javascript
const axios = require('axios');

async function handleIncomingCall(callInfo, botId, agentId) {
  try {
    // 1. Start bot session
    const startResponse = await axios.post('/api/bot-integration/start-session', {
      callInfo,
      botId,
      agentId
    });
    
    const { sessionId } = startResponse.data;
    console.log('Bot session started:', sessionId);
    
    // 2. The bot automatically plays welcome message
    
    // 3. Later, play additional message
    await axios.post('/api/bot-integration/play-message', {
      sessionId,
      message: 'I understand your concern. Let me transfer you to a specialist.'
    });
    
    // 4. Handle customer response
    await axios.post('/api/bot-integration/handle-response', {
      sessionId,
      customerText: 'Yes, please transfer me'
    });
    
    // 5. End session when call ends
    await axios.delete(`/api/bot-integration/session/${sessionId}`);
    
  } catch (error) {
    console.error('Bot call handling failed:', error);
  }
}
```

### Example 2: Integration with Vicidial Web UI

```javascript
// In your Vicidial agent interface
async function startBotForCall(callChannel, agentId) {
  const callInfo = {
    channel: callChannel,
    callId: `call_${Date.now()}`,
    customerNumber: getCustomerNumber(),
    agentNumber: agentId
  };
  
  try {
    const response = await fetch('/api/bot-integration/start-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callInfo,
        botId: 'default_bot',
        agentId
      })
    });
    
    const result = await response.json();
    if (result.success) {
      console.log('Bot started for call:', result.sessionId);
      // Store session ID for later use
      window.currentBotSession = result.sessionId;
    }
  } catch (error) {
    console.error('Failed to start bot:', error);
  }
}
```

## 🔍 Testing

### 1. **Run the Test Script**
```bash
node test-unified-bot.js
```

This will test the complete audio pipeline and verify everything works.

### 2. **Test Audio Generation**
```bash
curl -X POST http://localhost:3001/api/bot-integration/test-audio \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, this is a test message for audio verification."}'
```

### 3. **Check Service Status**
```bash
curl http://localhost:3001/api/bot-integration/status
```

## 🚨 Troubleshooting

### Issue 1: "TTS synthesis failed - no audio file generated"
**Cause**: TTS service not properly configured or Google Cloud credentials missing
**Solution**: 
- Verify TTS service configuration
- Check Google Cloud credentials
- Ensure audio cache directory exists

### Issue 2: "Audio playback failed"
**Cause**: Audio bridge service not connecting to Asterisk AMI
**Solution**:
- Verify AMI connection settings
- Check firewall settings for port 5038
- Ensure Asterisk AMI is enabled

### Issue 3: "Bot session not found"
**Cause**: Session expired or was already ended
**Solution**:
- Check session lifecycle management
- Verify session ID is correct
- Check for session cleanup issues

## 🔧 Configuration

### Environment Variables
```bash
# TTS Configuration
GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account.json

# Asterisk AMI Configuration
AMI_HOST=138.201.82.40
AMI_PORT=5038
AMI_USERNAME=admin
AMI_PASSWORD=1234

# Bot Configuration
SIP_BOT_ID=8001
SIP_BOT_PASSWORD=hello123
BOT_CAMPAIGN=001
```

### Audio Settings
The service is configured for optimal telephony:
- **Format**: LINEAR16 (WAV) for Asterisk compatibility
- **Sample Rate**: 8000 Hz (telephony standard)
- **Channels**: 1 (mono)
- **Speaking Rate**: 0.9 (slightly slower for clarity)
- **Volume**: +2.0 dB (boosted for phone calls)

## 📊 Monitoring

### Event Listeners
The service emits events for monitoring:

```javascript
unifiedBotService.on('bot_message_played', (data) => {
  console.log('Bot message played:', data);
});

unifiedBotService.on('bot_message_failed', (data) => {
  console.error('Bot message failed:', data);
});

unifiedBotService.on('bot_session_ended', (data) => {
  console.log('Bot session ended:', data);
});
```

### Logging
All operations are logged with `[UNIFIED-BOT]` prefix for easy filtering.

## 🎉 Success Indicators

When everything is working correctly, you should see:

1. **TTS Generation**: Audio files created in `audio_cache/` directory
2. **Audio Injection**: Success messages like "✅ Bot message played successfully via audio_bridge"
3. **Live Call Audio**: Bot voice audible in Vicidial live calls
4. **Session Management**: Active sessions visible in status endpoint
5. **Event Emission**: Real-time events for bot operations

## 🔄 Next Steps

1. **Test the Integration**: Run the test script to verify everything works
2. **Integrate with Your UI**: Use the API endpoints in your Vicidial interface
3. **Monitor Performance**: Watch logs and events for any issues
4. **Scale Up**: Add more bots and agents as needed

## 📞 Support

If you encounter issues:
1. Check the logs for `[UNIFIED-BOT]` messages
2. Verify all services are running
3. Test the audio endpoints individually
4. Check Asterisk AMI connection status

The Unified Bot Service should now provide a complete, working solution for bot audio in live Vicidial calls! 🎯
