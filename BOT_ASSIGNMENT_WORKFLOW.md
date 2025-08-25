# 🤖 BOT ASSIGNMENT WORKFLOW - COMPLETE GUIDE

## 📋 Table of Contents
1. [Database Structure](#database-structure)
2. [Complete Workflow](#complete-workflow)
3. [Step-by-Step Process](#step-by-step-process)
4. [API Endpoints](#api-endpoints)
5. [Real-time Monitoring](#real-time-monitoring)
6. [Troubleshooting](#troubleshooting)

---

## 🗄️ DATABASE STRUCTURE

### **Firebase Collections**

#### **1. `bots` Collection**
```javascript
{
  id: "bot_123",
  name: "Sales Bot",
  description: "Handles sales calls",
  voice: "en-US-Standard-A",
  ttsConfig: {
    speakingRate: 1.0,
    pitch: 0.0,
    volumeGainDb: 0.0
  },
  sttConfig: "en-US-telephony",
  script: "Welcome: Hello, thank you for calling...",
  intents: [
    {
      name: "greeting",
      keywords: ["hello", "hi", "good morning"],
      action: "respond",
      response: "Hello! How can I help you today?"
    }
  ],
  isActive: false,
  assignedAgent: null,
  campaign: null,
  assignmentId: null,
  callActions: {
    onWelcome: "continue",
    onNoResponse: "repeat",
    onUnknownInput: "clarify",
    onIntentMatch: "execute",
    maxRetries: 3
  },
  settings: {
    conversationTimeout: 30000,
    silenceTimeout: 5000,
    maxConversationDuration: 300000,
    enableInterruption: true
  },
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z"
}
```

#### **2. `bot_assignments` Collection**
```javascript
{
  id: "assignment_456",
  botId: "bot_123",
  agentId: "8001",
  campaignId: "001",
  assignedAt: "2024-01-01T10:00:00Z",
  status: "active", // active, inactive, paused, error
  assignedBy: "admin_session_789",
  callHandlingSettings: {
    autoAnswer: false,
    transferOnTimeout: true,
    timeoutDuration: 30000,
    maxQueuedCalls: 5,
    enableBotFiltering: true
  },
  statistics: {
    totalCallsHandled: 0,
    transferredCalls: 0,
    rejectedCalls: 0,
    completedCalls: 0,
    averageHandlingTime: 0
  },
  createdAt: "2024-01-01T10:00:00Z",
  updatedAt: "2024-01-01T10:00:00Z"
}
```

#### **3. `agents` Collection**
```javascript
{
  id: "8001",
  userId: "agent8001",
  name: "John Doe",
  status: "available", // available, busy, offline, ready
  campaignId: "001",
  sessionId: "vicidial_session_123",
  lastLogin: "2024-01-01T10:00:00Z",
  settings: {
    autoAnswer: true,
    maxCalls: 3
  },
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T10:00:00Z"
}
```

#### **4. `campaigns` Collection**
```javascript
{
  id: "001",
  name: "Sales Campaign",
  status: "active",
  dialerLevel: 1,
  maxAgents: 10,
  settings: {
    autoDial: true,
    maxCallsPerAgent: 5
  },
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z"
}
```

#### **5. `call_logs` Collection**
```javascript
{
  id: "call_789",
  botId: "bot_123",
  agentId: "8001",
  campaignId: "001",
  callId: "vicidial_call_456",
  status: "completed", // ringing, answered, completed, failed
  startTime: "2024-01-01T10:30:00Z",
  endTime: "2024-01-01T10:35:00Z",
  duration: 300,
  conversationHistory: [
    {
      type: "bot",
      message: "Hello, thank you for calling",
      timestamp: "2024-01-01T10:30:05Z"
    },
    {
      type: "user",
      message: "Hi, I'm interested in your product",
      timestamp: "2024-01-01T10:30:10Z"
    }
  ],
  disposition: "SALE",
  createdAt: "2024-01-01T10:30:00Z"
}
```

---

## 🔄 COMPLETE WORKFLOW

### **Phase 1: Bot Creation & Configuration**
```
1. Admin creates bot via frontend
2. Bot stored in Firebase `bots` collection
3. Bot configured with script, voice, intents
4. Bot status: inactive
```

### **Phase 2: Bot Assignment**
```
1. Admin assigns bot to agent via API
2. Assignment record created in `bot_assignments` collection
3. Bot updated with assignedAgent and campaign
4. Bot status: active
```

### **Phase 3: Agent Login & Activation**
```
1. System automatically logs agent into Vicidial
2. Agent session established
3. Bot starts monitoring for calls
4. Agent status: ready
```

### **Phase 4: Call Handling**
```
1. Incoming call detected
2. Bot intercepts call
3. Bot generates TTS audio from script
4. Bot plays audio to customer
5. Bot listens for customer response
6. Bot processes intent and responds
7. Call logged in `call_logs` collection
```

---

## 📝 STEP-BY-STEP PROCESS

### **Step 1: Bot Creation**
```javascript
// Frontend: Create Bot Form
POST /api/bots
{
  "name": "Sales Bot",
  "description": "Handles sales calls",
  "voice": "en-US-Standard-A",
  "script": "Welcome: Hello, thank you for calling...",
  "intents": [...],
  "isActive": false
}

// Backend: BotService.createBot()
const bot = {
  name: botData.name,
  description: botData.description,
  voice: botData.voice,
  script: botData.script,
  intents: botData.intents,
  isActive: false,
  assignedAgent: null,
  campaign: null
};

const botId = await createDocument(COLLECTIONS.BOTS, bot);
```

### **Step 2: Bot Assignment**
```javascript
// Frontend: Assign Bot to Agent
POST /api/bots/:id/assign-agent
{
  "agentId": "8001",
  "campaign": "001",
  "agentPassword": "hello123"
}

// Backend: BotAssignmentService.assignBotToAgent()
// 1. Validate bot exists and is active
const bot = await botService.getBot(botId);

// 2. Validate agent exists in Vicidial
const agents = await vicidialService.getAgents(sessionId);
const agent = agents.find(a => a.id === agentId);

// 3. Create assignment record
const assignmentData = {
  botId,
  agentId,
  campaignId,
  assignedAt: new Date(),
  status: 'active',
  assignedBy: sessionId,
  callHandlingSettings: {...},
  statistics: {...}
};

const assignmentId = await createDocument(COLLECTIONS.BOT_ASSIGNMENTS, assignmentData);

// 4. Update bot with assignment
await botService.updateBot(botId, {
  assignedAgent: agentId,
  campaign: campaignId,
  assignmentId: assignmentId
});

// 5. Store in memory for immediate tracking
this.activeAssignments.set(assignmentId, {
  id: assignmentId,
  ...assignmentData,
  bot,
  agent,
  queuedCalls: []
});
```

### **Step 3: Agent Login & Activation**
```javascript
// Backend: Auto-login agent into Vicidial
const loginResult = await vicidialService.autoLoginAgentForBot(agentId, campaignId, agentPassword);

if (loginResult.success) {
  // Store agent session
  this.agentSessions.set(agentId, {
    sessionId: loginResult.sessionId,
    loginTime: new Date(),
    status: 'logged_in',
    campaignId: campaignId
  });
  
  // Make agent ready
  await this.forceAgentReady(agentId, loginResult.sessionId);
}
```

### **Step 4: Call Detection & Handling**
```javascript
// Backend: AMI Event Handler (server.js)
ami.on('managerevent', (evt) => {
  if (evt.event === 'Dial') {
    // Check if this call should be handled by a bot
    const botAssignment = this.checkIfBotShouldHandle(evt);
    
    if (botAssignment) {
      // Prepare bot for call
      this.prepareBotForCall(evt, botAssignment);
    }
  }
});

// Backend: BotService.handleIncomingCall()
async handleIncomingCall(callId, botId, callData) {
  // 1. Create call session
  const session = {
    callId,
    botId,
    startTime: new Date(),
    status: 'connected',
    callData,
    conversationHistory: [],
    currentIntent: null
  };
  
  this.callSessions.set(callId, session);
  
  // 2. Start conversation
  await this.startConversation(callId);
}
```

### **Step 5: Audio Generation & Playback**
```javascript
// Backend: BotService.startConversation()
async startConversation(callId) {
  const session = this.callSessions.get(callId);
  const bot = this.activeBots.get(session.botId);
  
  // 1. Extract welcome message from script
  const welcomeMessage = this.extractWelcomeMessage(bot.script);
  
  // 2. Generate TTS audio
  const audioData = await ttsService.synthesizeSpeech(welcomeMessage, {
    voice: bot.voice,
    ...bot.ttsConfig
  });
  
  // 3. Play audio to call via AudioBridgeService
  const audioPlayResult = await audioBridgeService.playAudioToCall(
    callId, 
    audioData, 
    bot.assignedAgent, 
    bot.vicidialSessionId
  );
  
  // 4. Start STT for user response
  await sttService.startStreamingRecognition(callId, {
    sttConfig: bot.sttConfig
  });
}
```

### **Step 6: Conversation Processing**
```javascript
// Backend: Process user input
async processUserInput(callId, transcript, confidence) {
  const session = this.callSessions.get(callId);
  const bot = this.activeBots.get(session.botId);
  
  // 1. Add user input to conversation history
  session.conversationHistory.push({
    type: 'user',
    message: transcript,
    confidence,
    timestamp: new Date()
  });
  
  // 2. Process intent
  const intent = await this.processIntent(transcript, bot.intents);
  session.currentIntent = intent;
  
  // 3. Generate bot response
  const botResponse = await this.generateBotResponse(session, bot, intent);
  
  // 4. Play response audio
  const responseAudio = await ttsService.synthesizeSpeech(botResponse, {
    voice: bot.voice
  });
  
  await audioBridgeService.playAudioToCall(
    callId,
    responseAudio,
    bot.assignedAgent,
    bot.vicidialSessionId
  );
}
```

### **Step 7: Call Completion & Logging**
```javascript
// Backend: Log call completion
async logCallCompletion(callId, action) {
  const session = this.callSessions.get(callId);
  
  const callLog = {
    botId: session.botId,
    agentId: session.agentId,
    campaignId: session.campaignId,
    callId: callId,
    status: 'completed',
    startTime: session.startTime,
    endTime: new Date(),
    duration: new Date() - session.startTime,
    conversationHistory: session.conversationHistory,
    disposition: action
  };
  
  await createDocument(COLLECTIONS.CALL_LOGS, callLog);
  
  // Update assignment statistics
  await this.updateAssignmentStatistics(session.assignmentId, action);
}
```

---

## 🌐 API ENDPOINTS

### **Bot Management**
```javascript
// Create bot
POST /api/bots
{
  "name": "Sales Bot",
  "script": "Welcome: Hello...",
  "voice": "en-US-Standard-A"
}

// Assign bot to agent
POST /api/bots/:id/assign-agent
{
  "agentId": "8001",
  "campaign": "001"
}

// Start bot
POST /api/bots/:id/start

// Stop bot
POST /api/bots/:id/stop
```

### **Assignment Management**
```javascript
// Get all assignments
GET /api/bot-assignments

// Get specific assignment
GET /api/bot-assignments/:id

// Update assignment settings
PUT /api/bot-assignments/:id
{
  "callHandlingSettings": {
    "autoAnswer": true,
    "timeoutDuration": 45000
  }
}
```

### **Call Control**
```javascript
// Accept call
POST /api/calls/:id/accept

// Reject call
POST /api/calls/:id/reject

// Transfer call
POST /api/calls/:id/transfer
{
  "targetAgent": "8002"
}
```

---

## 📊 REAL-TIME MONITORING

### **Memory Maps (In-Memory Tracking)**
```javascript
// BotAssignmentService
this.activeAssignments = new Map(); // assignmentId -> assignment data
this.agentSessions = new Map(); // agentId -> session info
this.botQueuedCalls = new Map(); // botId -> queued calls
this.agentAvailability = new Map(); // agentId -> availability status

// BotService
this.activeBots = new Map(); // botId -> bot instance
this.callSessions = new Map(); // callId -> call session
this.conversationStates = new Map(); // callId -> conversation state
```

### **Socket.io Events**
```javascript
// Real-time updates
socket.emit('bot_assigned', { botId, agentId, assignmentId });
socket.emit('call_started', { callId, botId, agentId });
socket.emit('call_ended', { callId, duration, disposition });
socket.emit('agent_status_changed', { agentId, status });
```

### **Logging**
```javascript
// Comprehensive logging
logger.info(`Bot ${botId} assigned to agent ${agentId}`);
logger.info(`Call ${callId} started for bot ${botId}`);
logger.info(`Audio played to call ${callId} via ${method}`);
logger.error(`Failed to play audio: ${error.message}`);
```

---

## 🔧 TROUBLESHOOTING

### **Common Issues & Solutions**

#### **1. Bot Not Speaking**
```javascript
// Check audio bridge
const audioStatus = audioBridgeService.getAudioStatus(callId);
console.log('Audio status:', audioStatus);

// Check TTS service
const audioData = await ttsService.synthesizeSpeech("Test message");
console.log('TTS working:', !!audioData.audio);

// Check AMI connection
const amiStatus = audioBridgeService.ami ? 'connected' : 'disconnected';
console.log('AMI status:', amiStatus);
```

#### **2. Agent Not Logging In**
```javascript
// Check Vicidial credentials
const loginResult = await vicidialService.loginAgent(agentId, password);
console.log('Login result:', loginResult);

// Check agent availability
const agentStatus = await this.checkAgentAvailability(agentId);
console.log('Agent status:', agentStatus);
```

#### **3. Calls Not Being Intercepted**
```javascript
// Check AMI events
ami.on('managerevent', (evt) => {
  console.log('AMI event:', evt.event, evt);
});

// Check bot assignment
const assignment = this.activeAssignments.get(assignmentId);
console.log('Assignment active:', assignment?.status === 'active');
```

### **Debug Commands**
```bash
# Test audio bridge
node debug/test_audio_bridge.js

# Test bot assignment
node debug/fix_bot_audio.js

# Check logs
tail -f logs/combined.log | grep -E "(Bot|Audio|AMI)"

# Test TTS
curl -X POST http://localhost:5000/api/tts/synthesize \
  -H "Content-Type: application/json" \
  -d '{"text": "Test message"}'
```

---

## 🎯 KEY INTEGRATION POINTS

### **1. Vicidial Integration**
- Puppeteer automation for admin/agent login
- AMI (Asterisk Manager Interface) for call control
- Real-time call event monitoring

### **2. Audio Processing**
- Google Cloud TTS for speech synthesis
- Google Cloud STT for speech recognition
- AudioBridgeService for call audio injection

### **3. Database Operations**
- Firebase Firestore for persistent storage
- In-memory maps for real-time tracking
- Automatic cleanup and statistics

### **4. Real-time Communication**
- Socket.io for live updates
- WebSocket connections for audio streaming
- Event-driven architecture

This complete workflow ensures that bots are properly assigned, agents are logged in, calls are intercepted, and audio is played to customers in real-time. 