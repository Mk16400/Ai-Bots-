# 🚀 Complete Seamless Integration - Unified Bot Service

## 🎯 What This Is

A **complete, production-ready bot integration system** that enables your Vicidial bots to:

✅ **Speak naturally** using Google Cloud TTS with optimized audio for telephony  
✅ **Listen intelligently** using Vosk STT for real-time speech recognition  
✅ **Manage conversations** with dynamic scripts stored in Firestore  
✅ **Handle calls automatically** with intelligent response classification  
✅ **Transfer/hangup calls** based on customer responses and script logic  
✅ **Integrate seamlessly** with live Vicidial calls and agent workflows  

## 🏗️ System Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Vicidial      │    │  Unified Bot     │    │   Firestore     │
│   Live Call     │◄──►│     Service      │◄──►│   Script DB     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Audio        │    │   Vosk STT       │    │   TTS Service   │
│   Injection    │    │   WebSocket      │    │   + Caching     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## 🚀 Quick Start

### Option 1: Windows (Recommended for Windows users)
```cmd
# Double-click or run:
quick-start.bat
```

### Option 2: Linux/Mac
```bash
# Make executable and run:
chmod +x quick-start.sh
./quick-start.sh
```

### Option 3: Manual Setup
```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your settings

# 3. Start Vosk STT server
python start-vosk-server.py &

# 4. Start main server
node server.js
```

## 🔧 Configuration

### Required Environment Variables

Create a `.env` file:

```bash
# Server Configuration
PORT=5000
NODE_ENV=development

# Firebase Configuration
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=./config/service-account-key.json

# Vosk STT Configuration
VOSK_WEBSOCKET_URL=ws://localhost:2700

# Vicidial Configuration
VICIDIAL_ADMIN_URL=https://your-vicidial.com/admin.php
VICIDIAL_ADMIN_USER=9999
VICIDIAL_ADMIN_PASSWORD=your-password
```

### Required Files

1. **Firebase Credentials**: Place in `config/` directory
2. **Vosk Models**: Download from [alphacephei.com/vosk/models](https://alphacephei.com/vosk/models)

## 📚 API Reference

### Core Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/bot-integration/start-session` | POST | Start new bot session |
| `/api/bot-integration/play-message` | POST | Play TTS message |
| `/api/bot-integration/handle-response` | POST | Process customer input |
| `/api/bot-integration/transfer-call` | POST | Transfer to human agent |
| `/api/bot-integration/hangup-call` | POST | End call |
| `/api/bot-integration/status` | GET | Service status |

### Complete API Documentation

See [COMPLETE_INTEGRATION_GUIDE.md](COMPLETE_INTEGRATION_GUIDE.md) for full API reference.

## 💡 Usage Examples

### 1. Start a Bot Session

```javascript
const response = await fetch('/api/bot-integration/start-session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    callInfo: {
      channel: 'SIP/test_channel_001',
      callId: 'call_123'
    },
    botConfig: {
      botId: 'sales_bot_001',
      voice: 'en-US-Standard-A'
    },
    agentId: 'agent_001'
  })
});

const { sessionId } = await response.json();
```

### 2. Handle Customer Response

```javascript
const response = await fetch('/api/bot-integration/handle-response', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 'session_123',
    customerText: 'Yes, I am interested',
    confidence: 0.9
  })
});
```

### 3. Transfer Call

```javascript
const response = await fetch('/api/bot-integration/transfer-call', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 'session_123',
    transferReason: 'customer_request'
  })
});
```

## 🧪 Testing

### Run Complete Test Suite

```bash
# Run all 13 integration tests
node test-complete-integration.js
```

### Test Individual Components

```bash
# Test TTS service
curl -X POST http://localhost:5000/api/bot-integration/test-audio \
  -H "Content-Type: application/json" \
  -d '{"message": "Test message"}'

# Check service status
curl http://localhost:5000/api/bot-integration/status
```

## 📝 Script Management

### Firestore Document Structure

```javascript
{
  "botId": "sales_bot_001",
  "name": "Sales Bot",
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
      }
    ]
  }
}
```

### Response Classification

The system automatically classifies customer responses:

- **"yes"** → Continue to next step
- **"no"** → Handle based on script actions
- **"repeat"** → Replay current message
- **"transfer"** → Transfer to human agent
- **"hangup"** → End call
- **"unrecognized"** → Continue to next step

## 🔄 Conversation Flow

### 1. **Session Start**
- Bot session created with Firestore script
- Vosk STT connection established
- Welcome message played via TTS
- Bot enters listening state

### 2. **Customer Response**
- STT processes customer audio
- Response classified automatically
- Bot generates appropriate response
- Response played via TTS

### 3. **Script Progression**
- Positive responses advance script
- Negative responses trigger actions
- Script completion triggers transfer
- Call actions executed automatically

### 4. **Call Management**
- Transfer to human agent
- Hangup call
- End bot session
- Cleanup resources

## 🚨 Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Vosk not connecting | Check `start-vosk-server.py` and port 2700 |
| Audio not playing | Verify LINEAR16/WAV format and 8kHz sample rate |
| Firebase errors | Check credentials and environment variables |
| STT not working | Verify Vosk models and WebSocket connection |

### Debug Mode

```bash
# Enable detailed logging
NODE_ENV=development
LOG_LEVEL=debug
```

### Logs

- **Main logs**: Check console output
- **Vosk logs**: Monitor Vosk server output
- **Firebase logs**: Check Firestore console

## 📊 Monitoring

### Service Status

```bash
# Check all services
curl http://localhost:5000/api/bot-integration/status
```

### Real-time Events

```javascript
unifiedBotService.on('bot_message_played', (data) => {
  console.log('Bot message played:', data);
});

unifiedBotService.on('call_transferred', (data) => {
  console.log('Call transferred:', data);
});
```

## 🔒 Security

### Production Considerations

- **Authentication**: Implement JWT or API keys
- **HTTPS**: Use SSL certificates
- **Rate Limiting**: Prevent API abuse
- **Input Validation**: Sanitize all inputs
- **Network Security**: Isolate sensitive operations

## 🚀 Production Deployment

### Prerequisites

1. Production Vicidial server
2. Vosk server with production models
3. Firebase project with proper credentials
4. SSL certificates
5. Load balancer

### Deployment Steps

```bash
# 1. Environment setup
NODE_ENV=production
PORT=5000

# 2. Process management
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 3. Monitoring
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
```

## 📁 File Structure

```
├── services/
│   ├── unifiedBotService.js      # Main bot service
│   ├── ttsService.js             # Text-to-speech
│   ├── audioBridgeService.js     # Audio injection
│   └── vicidialService.js        # Call management
├── routes/
│   └── botIntegration.js         # API endpoints
├── config/
│   └── firebase.js               # Firebase configuration
├── test-complete-integration.js  # Integration tests
├── quick-start.bat               # Windows quick start
├── quick-start.sh                # Linux/Mac quick start
├── COMPLETE_INTEGRATION_GUIDE.md # Detailed documentation
└── README_COMPLETE_INTEGRATION.md # This file
```

## 🎯 What You Get

### ✅ **Complete TTS/STT Pipeline**
- Google Cloud TTS with audio caching
- Vosk STT with real-time processing
- Optimized audio formats for telephony

### ✅ **Intelligent Conversation Management**
- Dynamic script loading from Firestore
- Automatic response classification
- Context-aware conversation flow

### ✅ **Live Call Integration**
- Real-time audio injection into Vicidial
- Multiple fallback methods
- Robust error handling

### ✅ **Automated Call Actions**
- Smart transfer decisions
- Automatic hangup logic
- Session lifecycle management

### ✅ **Production Ready**
- Comprehensive error handling
- Real-time monitoring
- Scalable architecture
- Security considerations

## 🚀 Getting Started

1. **Run the quick start script**:
   - Windows: `quick-start.bat`
   - Linux/Mac: `./quick-start.sh`

2. **Test the integration**:
   ```bash
   node test-complete-integration.js
   ```

3. **Start using the API**:
   - Create bot sessions
   - Handle customer responses
   - Manage call actions

4. **Customize for your needs**:
   - Modify scripts in Firestore
   - Adjust response classification
   - Configure audio settings

## 📚 Documentation

- **[COMPLETE_INTEGRATION_GUIDE.md](COMPLETE_INTEGRATION_GUIDE.md)** - Comprehensive technical guide
- **[test-complete-integration.js](test-complete-integration.js)** - Integration test examples
- **API endpoints** - See the guide for complete reference

## 🆘 Support

### Before Asking for Help

1. ✅ Check the troubleshooting section
2. ✅ Review the logs
3. ✅ Run the test suite
4. ✅ Verify configuration

### Getting Help

- Check the [COMPLETE_INTEGRATION_GUIDE.md](COMPLETE_INTEGRATION_GUIDE.md)
- Review error logs
- Test with simple scenarios first
- Verify all prerequisites are met

---

## 🎉 You're Ready!

Your **Complete Seamless Integration** is now ready to:

🎯 **Handle live Vicidial calls** with intelligent bot conversations  
🎯 **Process customer responses** automatically using STT  
🎯 **Manage complex scripts** stored in Firestore  
🎯 **Execute call actions** based on conversation context  
🎯 **Scale to production** with monitoring and security  

**Start with the quick start script, then dive into the comprehensive guide for advanced usage!**
