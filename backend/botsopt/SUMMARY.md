# 📋 Voicebot System Summary

## 🎯 Executive Summary

The Allegiant IT Solutions Voicebot Backend is a comprehensive Node.js application that bridges VICIdial dialer systems with AI-powered conversational bots. The system enables automated call handling with real-time speech recognition, text-to-speech responses, and intelligent call routing decisions.

---

## 🔑 Key System Components

### **1. Core Architecture**
- **Framework**: Express.js server with RESTful API design
- **Database**: Firebase Firestore for session and bot management
- **Speech Recognition**: VOSK offline model for real-time audio processing
- **Text-to-Speech**: Google Cloud TTS for natural voice responses
- **Web Automation**: Playwright for VICIdial browser automation
- **Call Control**: VICIdial AGC API and AMI integration

### **2. Main Integration Points**
```
VICIdial ←→ Bot Backend ←→ Speech Processing ←→ Firebase
    ↓              ↓              ↓              ↓
  Calls       API Control    Audio I/O      Session Data
```

### **3. Critical File Analysis**
| File | Purpose | Lines | Key Functions |
|------|---------|--------|---------------|
| `index.js` | Main server | 416 | API endpoints, session management |
| `vicidialWebAutomation.js` | Web automation | 744 | Agent login, session extraction |
| `vicidialApiClient.js` | API wrapper | 154 | Call control, agent management |
| `assignBotToCampaign.js` | Agent automation | 301 | Auto-login, verification |
| `liveSTTHandler.js` | Speech recognition | 36 | VOSK audio processing |
| `TTSService.js` | Text-to-speech | 48 | Google Cloud TTS |

---

## 🚀 Core Functionality

### **Bot Session Initialization**
1. **Agent Web Login**: Playwright automates VICIdial login
2. **Session ID Extraction**: Multiple methods extract 7-digit session IDs
3. **Call Setup**: Conference bridge with customer, agent, and bot
4. **Script Loading**: Firestore retrieves bot conversation scripts
5. **Audio Generation**: TTS creates initial bot response

### **Conversation Management**
1. **Audio Processing**: Client uploads user speech audio
2. **Speech Recognition**: VOSK converts audio to text
3. **Response Classification**: Keyword-based intent recognition
4. **Decision Logic**: Route to transfer, hangup, or continue
5. **TTS Response**: Generate next bot audio response

### **Agent Management**
1. **Automated Creation**: Create agents in VICIdial system
2. **Session Management**: Track and refresh agent sessions
3. **Verification**: Test agent functionality before use
4. **Multi-Agent Support**: Handle agents 8001-8030 concurrently

---

## 🔧 Technical Specifications

### **Dependencies & Technologies**
```json
{
  "core": ["express", "cors", "dotenv"],
  "database": ["firebase-admin"],
  "speech": ["vosk", "@google-cloud/text-to-speech"],
  "automation": ["playwright"],
  "vicidial": ["asterisk-ami-client", "node-fetch"],
  "utilities": ["bcryptjs", "mysql2", "ws"]
}
```

### **Environment Configuration**
- **Server**: Port 8080, CORS enabled, 10MB body limit
- **VICIdial**: HTTPS API with custom SSL agent
- **Database**: MySQL + Firebase hybrid storage
- **Speech**: VOSK model + Google Cloud TTS
- **Security**: Environment-based credential management

### **Session Management**
- **VICIdial Sessions**: 7-digit IDs stored in memory Map
- **Firestore Sessions**: Persistent conversation tracking
- **Agent Range**: 8001-8030 supported agent numbers
- **Session Lifecycle**: Create → Process → Transfer/Hangup → Cleanup

---

## 📊 API Endpoints Summary

### **Authentication & Management**
- `POST /web-login-agent` - Web-based agent login
- `POST /assign-bot-with-auto-login` - Automated agent setup
- `POST /refresh-agent-session` - Session renewal
- `GET /available-agents` - Active agent listing

### **Bot Operations**  
- `POST /start-bot-session` - Initialize conversation
- `POST /bot-session/:sessionId/respond` - Process user response
- `GET /active-bots` - Bot configuration listing
- `POST /bot` - Create/update bot scripts

### **Data & Utilities**
- `GET /campaigns` - VICIdial campaign data
- `GET /vcdial-agents` - Agent information
- `GET /hello` - Health check endpoint
- `Static /audio/*` - TTS audio file serving

---

## 🎯 Call Flow Architecture

### **Successful Transfer Flow**
```
Incoming Call → VICIdial → Bot Session Start → 
Speech Recognition → "Yes" Classification → 
Transfer to Human Agent → Call Bridge → Recording
```

### **Call Termination Flow**
```
Incoming Call → VICIdial → Bot Session Start →
Speech Recognition → "No" Classification →
Hangup Call → Agent Status Update → Session Cleanup
```

### **Conversation Continuation**
```
User Response → VOSK Processing → "Unrecognized" → 
Next Script Step → TTS Generation → Audio Response → 
Wait for Next Input
```

---

## 🔐 Security & Configuration

### **Authentication Layers**
1. **VICIdial API**: User 9999 with API credentials
2. **Agent Level**: Individual agent login credentials  
3. **Session Security**: Dynamic 7-digit session IDs
4. **Firebase Auth**: Service account authentication
5. **HTTPS**: All external communications encrypted

### **Configuration Requirements**
- **VICIdial Server**: API access, campaign 001, extension 8600051
- **VOSK Model**: English small model (~50MB download)
- **Google Cloud**: TTS API with service account
- **Firebase**: Firestore database with collections setup
- **Node.js**: Version 16+ with Playwright browser automation

---

## 📈 Performance & Scalability

### **Optimization Features**
- **Memory Management**: VOSK recognizer cleanup after each use
- **Session Caching**: In-memory agent session storage
- **Connection Pooling**: HTTPS agent with keep-alive
- **Async Processing**: Non-blocking speech recognition
- **Static File Serving**: Efficient TTS audio delivery

### **Scalability Design**
- **Stateless Operations**: Each request independent
- **Database Persistence**: Firebase survives server restarts
- **Multi-Agent Support**: Concurrent agent handling
- **Error Recovery**: Automatic session restoration
- **Load Distribution**: Ready for horizontal scaling

---

## 🚨 Critical Dependencies

### **External Services**
1. **VICIdial Server**: `allegientlead.dialerhosting.com`
2. **MySQL Database**: Port 56645 for direct queries
3. **Google Cloud TTS**: Service account API access
4. **Firebase Firestore**: Bot and session storage
5. **VOSK Models**: Offline speech recognition

### **System Requirements**
- **Memory**: 2GB minimum (4GB recommended)
- **Storage**: 500MB for dependencies + models
- **Network**: HTTPS access to VICIdial server
- **Browser**: Chromium for Playwright automation

---

## 🔍 Monitoring & Troubleshooting

### **Key Monitoring Points**
- **Session Creation Rate**: New bot sessions per minute
- **Speech Recognition Latency**: VOSK processing time
- **VICIdial API Response**: Success/failure rates
- **Agent Login Success**: Web automation reliability
- **Memory Usage**: Node.js heap monitoring

### **Common Issues & Solutions**
1. **Session Not Found**: Re-login via `/web-login-agent`
2. **Speech Recognition Failure**: Check VOSK model path
3. **TTS Generation Error**: Verify Google Cloud credentials
4. **VICIdial API Timeout**: Check network connectivity
5. **Browser Automation Failure**: Update Playwright browsers

---

## 📋 Deployment Checklist

### **Pre-Deployment**
- [ ] Environment variables configured
- [ ] VOSK model downloaded and placed
- [ ] Firebase project setup with collections
- [ ] Google Cloud TTS credentials configured
- [ ] VICIdial server access verified
- [ ] Node.js dependencies installed
- [ ] Playwright browsers installed

### **Production Setup**
- [ ] Process manager (PM2) configured
- [ ] HTTPS certificates installed
- [ ] Database backups scheduled
- [ ] Logging and monitoring enabled
- [ ] Error alerting configured
- [ ] Performance metrics tracking

---

## 🎊 Conclusion

This voicebot system represents a sophisticated integration between modern web technologies and traditional telephony infrastructure. It successfully bridges the gap between VICIdial's dialer capabilities and AI-powered conversation management, enabling automated call handling with intelligent routing decisions based on speech recognition and natural language processing.

The modular architecture, comprehensive error handling, and scalable design make it suitable for production deployment in call center environments requiring automated initial call screening and routing capabilities.

**Generated**: August 11, 2025  
**Analysis Scope**: Complete codebase (1,774 lines across 11 core files)  
**Documentation**: 6 comprehensive guides + detailed code analysis
