# Complete Seamless Integration Guide

## 🎯 Overview

This guide documents the complete seamless integration of the Unified Bot Service with STT (Speech-to-Text), Vosk, Firestore script management, and call actions for live Vicidial calls.

## 🏗️ Architecture

### Core Components

1. **UnifiedBotService** - Central orchestrator for bot lifecycle
2. **TTS Service** - Google Cloud Text-to-Speech with audio caching
3. **STT Service** - Vosk-based Speech-to-Text with WebSocket
4. **Audio Bridge Service** - Audio injection into live Vicidial calls
5. **Firestore Integration** - Bot script storage and retrieval
6. **Vicidial Service** - Call management (transfer, hangup)

### Data Flow

```
Customer Call → Vicidial → Bot Session → TTS → Audio Injection → Customer Response → STT → Script Logic → Next Action
```

## 🔧 Configuration

### Environment Variables

```bash
# Vosk STT Configuration
VOSK_WEBSOCKET_URL=ws://localhost:2700

# Firebase Configuration
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=./config/service-account-key.json

# Vicidial Configuration
VICIDIAL_ADMIN_URL=https://your-vicidial.com/admin.php
VICIDIAL_ADMIN_USER=9999
VICIDIAL_ADMIN_PASSWORD=your-password
```

### Audio Configuration

```javascript
// Optimized for Vicidial/Asterisk
{
  voice: 'en-US-Standard-A',
  speakingRate: 0.9,        // Slower for clarity
  pitch: 0.0,
  volumeGainDb: 2.0,        // Boost volume
  audioEncoding: 'LINEAR16', // WAV format for Asterisk
  sampleRate: 8000           // 8kHz for telephony
}
```

## 🚀 API Endpoints

### Bot Session Management

#### Start Bot Session
```http
POST /api/bot-integration/start-session
Content-Type: application/json

{
  "callInfo": {
    "channel": "SIP/test_channel_001",
    "callId": "call_123",
    "callerId": "+1234567890"
  },
  "botConfig": {
    "botId": "bot_001",
    "voice": "en-US-Standard-A",
    "script": {
      "welcome": "Hello! How can I help you?",
      "steps": [...]
    }
  },
  "agentId": "agent_001"
}
```

#### Get Session Details
```http
GET /api/bot-integration/session/{sessionId}
```

#### End Bot Session
```http
DELETE /api/bot-integration/session/{sessionId}
```

### Audio and Message Management

#### Play Message
```http
POST /api/bot-integration/play-message
Content-Type: application/json

{
  "sessionId": "session_123",
  "message": "Your message here"
}
```

#### Handle Customer Response
```http
POST /api/bot-integration/handle-response
Content-Type: application/json

{
  "sessionId": "session_123",
  "customerText": "Yes, I'm interested",
  "confidence": 0.9
}
```

### Call Actions

#### Transfer Call
```http
POST /api/bot-integration/transfer-call
Content-Type: application/json

{
  "sessionId": "session_123",
  "transferReason": "customer_request"
}
```

#### Hangup Call
```http
POST /api/bot-integration/hangup-call
Content-Type: application/json

{
  "sessionId": "session_123",
  "reason": "conversation_complete"
}
```

### Script Management

#### Get Bot Script
```http
GET /api/bot-integration/bot-script/{botId}
```

#### Update Session Config
```http
PUT /api/bot-integration/session/{sessionId}/config
Content-Type: application/json

{
  "voice": "en-US-Standard-B",
  "speakingRate": 0.8,
  "volumeGainDb": 3.0
}
```

## 📝 Script Structure

### Firestore Document Format

```javascript
{
  "botId": "bot_001",
  "name": "Sales Bot",
  "voice": "en-US-Standard-A",
  "script": {
    "welcome": "Hello! Thank you for calling our service.",
    "steps": [
      {
        "id": 1,
        "message": "Are you interested in our premium service?",
        "expectedResponse": "yes_no",
        "actions": ["continue", "hangup_on_no"]
      },
      {
        "id": 2,
        "message": "Great! Let me tell you more about our features.",
        "expectedResponse": "general",
        "actions": ["continue"]
      },
      {
        "id": 3,
        "message": "Would you like to speak with a sales representative?",
        "expectedResponse": "yes_no",
        "actions": ["transfer_on_yes", "hangup_on_no"]
      }
    ]
  }
}
```

### Response Classification

The system automatically classifies customer responses:

- **"yes"** - Positive responses (yes, yeah, sure, ok)
- **"no"** - Negative responses (no, nope, never)
- **"repeat"** - Clarification requests (repeat, again, what)
- **"transfer"** - Human agent requests (speak to someone, human)
- **"hangup"** - End call requests (goodbye, bye, end call)
- **"unrecognized"** - Default for unmatched input

## 🔄 Conversation Flow

### 1. Session Start
```javascript
// Bot session created with Firestore script
const sessionId = await unifiedBotService.startBotSession(callInfo, botConfig, agentId);

// Vosk STT connection established
// Welcome message played via TTS
// Bot enters listening state
```

### 2. Customer Response Processing
```javascript
// STT processes customer audio
const classification = classifyCustomerResponse(customerText);

// Bot generates appropriate response
const botResponse = await generateBotResponse(botSession, customerText, classification);

// Response played via TTS and audio injection
```

### 3. Script Progression
```javascript
// Positive response or unrecognized → Advance to next step
if (classification === "yes" || classification === "unrecognized") {
  return await advanceScript(botSession);
}

// Negative response → Handle based on script actions
if (classification === "no") {
  return await handleNegativeResponse(botSession);
}
```

### 4. Call Actions
```javascript
// Transfer to human agent
if (classification === "transfer" || scriptCompleted) {
  await transferCallToHuman(botSession);
}

// Hangup call
if (classification === "hangup" || shouldHangup) {
  await hangupCall(botSession);
}
```

## 🧪 Testing

### Run Complete Integration Test

```bash
# Install dependencies
npm install

# Start the server
npm start

# Run comprehensive test suite
node test-complete-integration.js
```

### Test Individual Components

```bash
# Test TTS service
curl -X POST http://localhost:5000/api/bot-integration/test-audio \
  -H "Content-Type: application/json" \
  -d '{"message": "Test message"}'

# Test service status
curl http://localhost:5000/api/bot-integration/status
```

## 🚨 Troubleshooting

### Common Issues

#### 1. Vosk Connection Failed
```bash
# Check Vosk server status
netstat -an | grep 2700

# Start Vosk server
python start-vosk-server.py
```

#### 2. Audio Not Playing in Vicidial
- Verify audio format (LINEAR16/WAV, 8kHz)
- Check audioBridgeService configuration
- Ensure Vicidial channel is active
- Verify AMI permissions

#### 3. Firestore Connection Issues
```bash
# Check Firebase credentials
ls -la config/service-account-key.json

# Verify environment variables
echo $GOOGLE_APPLICATION_CREDENTIALS
```

#### 4. STT Not Working
- Check Vosk model installation
- Verify WebSocket connection
- Check audio sample rate (8kHz)
- Monitor Vosk server logs

### Debug Mode

Enable detailed logging:

```javascript
// In your environment
NODE_ENV=development
LOG_LEVEL=debug

// Or in code
logger.level = 'debug';
```

## 📊 Monitoring

### Service Status

```http
GET /api/bot-integration/status
```

Response:
```json
{
  "success": true,
  "status": {
    "activeSessions": 5,
    "activeCalls": 5,
    "voskConnections": 5,
    "serviceStatus": "running",
    "firestoreStatus": "connected"
  }
}
```

### Session Monitoring

```http
GET /api/bot-integration/session/{sessionId}/conversation
```

### Event Logging

The service emits events for monitoring:

```javascript
unifiedBotService.on('bot_message_played', (data) => {
  console.log('Bot message played:', data);
});

unifiedBotService.on('call_transferred', (data) => {
  console.log('Call transferred:', data);
});

unifiedBotService.on('call_hungup', (data) => {
  console.log('Call hung up:', data);
});
```

## 🔒 Security Considerations

### API Security
- Implement authentication for production use
- Use HTTPS for all communications
- Rate limiting for API endpoints
- Input validation and sanitization

### Vicidial Integration
- Secure AMI credentials
- Network isolation for sensitive operations
- Audit logging for all call actions

### Firestore Security
- Proper IAM roles and permissions
- Data encryption at rest and in transit
- Regular security audits

## 🚀 Production Deployment

### Prerequisites
1. Production Vicidial server
2. Vosk server with production models
3. Firebase project with proper credentials
4. SSL certificates for HTTPS
5. Load balancer configuration

### Deployment Steps
1. **Environment Setup**
   ```bash
   # Production environment variables
   NODE_ENV=production
   PORT=5000
   VOSK_WEBSOCKET_URL=ws://your-vosk-server:2700
   ```

2. **Service Configuration**
   ```bash
   # PM2 process management
   npm install -g pm2
   pm2 start ecosystem.config.js
   pm2 save
   pm2 startup
   ```

3. **Monitoring Setup**
   ```bash
   # Health checks
   pm2 install pm2-logrotate
   pm2 set pm2-logrotate:max_size 10M
   ```

4. **Backup and Recovery**
   - Regular Firestore backups
   - Audio file cleanup policies
   - Session data retention policies

## 📚 Additional Resources

### Documentation
- [Vosk Documentation](https://alphacephei.com/vosk/)
- [Google Cloud TTS API](https://cloud.google.com/text-to-speech)
- [Firebase Firestore](https://firebase.google.com/docs/firestore)
- [Vicidial API Reference](https://www.vicidial.org/docs/)

### Support
- Check logs in `logs/` directory
- Monitor system resources
- Review Vicidial server logs
- Test with simple scenarios first

---

## 🎉 Conclusion

This complete seamless integration provides:

✅ **Full TTS/STT Pipeline** - From text to speech and back  
✅ **Intelligent Script Management** - Dynamic conversation flows  
✅ **Live Call Integration** - Real-time audio injection  
✅ **Automated Call Actions** - Transfer and hangup based on responses  
✅ **Comprehensive Monitoring** - Real-time status and event tracking  
✅ **Production Ready** - Scalable, secure, and maintainable  

The system is now ready to handle live Vicidial calls with intelligent bot conversations, automatic response classification, and seamless call management based on customer interactions.
