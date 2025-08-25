# Alphonic Bots - Manual Testing Startup Guide

## ✅ Integration Status

Both frontend and backend are **perfectly integrated** and ready for manual testing. All the enhanced bot assignment, agent activation, and monitoring features have been integrated into your system.

## 🚀 Quick Start

### 1. Start the Backend Server
```bash
cd backend
node server.js
```

**Expected Output:**
- Server starts on http://localhost:5000
- Bot Activation System initializes
- AMI logging is disabled (clean logs)
- Real-time agent monitoring starts
- Python Vosk server starts in background
- All services initialize (TTS, STT, etc.)

### 2. Start the Frontend
```bash
cd frontend
npm start
```

**Expected Output:**
- React app starts on http://localhost:3000
- Connects to backend API at http://localhost:5000

## 🎯 Manual Testing Workflow

### Phase 1: Login and Setup
1. **Login to Admin Interface**
   - Go to http://localhost:3000
   - Login with your admin credentials
   - JWT authentication will work automatically

### Phase 2: Create Bot
2. **Create a Bot via Frontend**
   - Navigate to Bot Management
   - Click "Create New Bot"
   - Fill in bot details:
     - Name: "Test Bot 1"
     - Voice: Select from available voices
     - Script: Add a welcome message
     - TTS/STT settings

### Phase 3: Fetch Available Agents
3. **Get Available Agents**
   - Go to Agent Management
   - The frontend will call `/api/agents` or `/api/vicidial/agents`
   - You should see your Vicidial agents (including agent 1001)

### Phase 4: Assign Bot to Agent
4. **Manual Bot Assignment via Frontend**
   - Go to Bot Assignment section
   - Select your created bot
   - Select an available agent (e.g., 1001)
   - Select campaign (001)
   - Click "Assign Bot"
   
   **Backend will automatically:**
   - Assign bot to agent
   - Force agent to READY status
   - Set dialer level to 2
   - Start real-time monitoring

### Phase 5: Monitor Everything

#### Backend Terminal Monitoring
Watch for these logs in your backend terminal:
- `✅ Bot assignment successful`
- `✅ Agent 1001 is READY and can receive calls`
- `[BOT-PREPARE]` messages when calls come in
- `[BOT-BRIDGE]` messages during call bridging
- `Enhanced bot session started` for actual bot calls

#### Vicidial Real-time Monitoring
1. **Admin Real-time Screen**
   - Go to your Vicidial admin interface
   - Navigate to Real-time → Agent Status
   - Monitor agent 1001 status changes

2. **Agent Interface**
   - Login to agent interface with agent 1001
   - Should show READY status
   - Monitor for incoming calls

## 🔧 Available API Endpoints

### Enhanced Endpoints (Integrated)
- `POST /api/bots/:botId/assign-with-activation` - Enhanced assignment
- `POST /api/quick-assign` - Quick assignment
- `GET /api/bot-activation-status` - System status
- `POST /api/force-agent-ready/:agentId` - Force agent ready
- `POST /api/aggressive-activate/:agentId` - Aggressive activation
- `GET /api/diagnostic/quick` - Quick diagnostic
- `GET /api/status-with-autofix` - Status with auto-fix

### Health Check Endpoints
- `GET /health` - Basic health check
- `GET /api/health` - API health check

## 🛠 Configuration Files

### Backend (.env)
- ✅ `ENABLE_AMI_LOGGING=false` (Clean logs)
- ✅ `USE_MOCK_VICIDIAL=false` (Real Vicidial)
- ✅ All Vicidial credentials configured
- ✅ JWT secret configured

### Frontend (.env)
- ✅ `REACT_APP_API_URL=http://localhost:5000`
- ✅ Firebase configuration
- ✅ Proxy setup in package.json

## 📊 What to Monitor During Testing

### 1. Backend Logs (Terminal)
Watch for these key messages:
```
[SYSTEM] Bot Activation System initialized successfully
[SYSTEM] Agent 1001 is READY and can receive calls
[BOT-PREPARE] Preparing bot for call
[BOT-BRIDGE] Enhanced bot session started: session_id
```

### 2. Vicidial Agent Status
- Agent should show READY status
- Dialer level should be set to 2
- Campaign should be active

### 3. Frontend UI
- Bot creation forms work
- Agent lists populate
- Assignment interface functions
- Real-time status updates

## 🔍 Troubleshooting

### If Authentication Fails
- Check JWT token in browser localStorage
- Verify admin credentials in backend .env
- Check network tab in browser dev tools

### If Agent Assignment Fails
- Check Vicidial credentials in backend .env
- Verify agent exists in Vicidial system
- Check backend logs for specific errors

### If Bot Calls Don't Work
- Verify AMI connection to Asterisk
- Check audio file generation
- Monitor backend logs during calls

## 🎉 Success Indicators

You'll know everything is working when:

1. **✅ Backend starts cleanly** without spam logs
2. **✅ Frontend connects** and loads data
3. **✅ Bot creation** works via frontend
4. **✅ Agent assignment** succeeds and shows agent as READY
5. **✅ Real-time monitoring** shows correct status
6. **✅ Bot calls** trigger the enhanced session system

## 📝 Next Steps After Verification

Once manual testing confirms everything works:

1. **Test actual phone calls** to the assigned agent
2. **Monitor bot audio playback** during calls
3. **Verify STT transcription** works
4. **Test call flow automation**
5. **Monitor performance** under load

---

**Your system is fully integrated and ready for comprehensive manual testing!** 🚀
