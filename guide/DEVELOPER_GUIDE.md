# ViciDial AI Bot System - Complete Developer Guide

## 📋 Table of Contents
1. [API Reference](#api-reference)
2. [Bot Model API](#bot-model-api)
3. [Session Model API](#session-model-api)
4. [ViciDial API Integration](#vicidial-api-integration)
5. [Google Cloud TTS API](#google-cloud-tts-api)
6. [Firebase API Operations](#firebase-api-operations)
7. [Core Functions & Methods](#core-functions--methods)
8. [Automation Scripts API](#automation-scripts-api)
9. [Error Handling & Logging](#error-handling--logging)
10. [Database Schema](#database-schema)
11. [Environment Configuration](#environment-configuration)
12. [Testing & Debugging](#testing--debugging)

---

# 🔌 API Reference

## Bot Model API

### **Class: Bot**
**File**: `src/models/Bot.js`
**Purpose**: Firebase-based bot management with CRUD operations

#### **Constructor**
```javascript
const bot = new Bot(data);
```

**Parameters:**
```javascript
{
  id?: string,                    // UUID (auto-generated if not provided)
  name: string,                   // Bot display name
  description: string,            // Bot description
  isActive: boolean,              // Bot active status
  language: string,               // Default: 'en'
  voice: {                        // Voice configuration
    provider: string,             // 'googlecloud'
    voice: string,                // 'en-US-Journey-D'
    speed: number,                // 1.0 (normal speed)
    pitch: number,                // 0.0 (default pitch)
    volumeGainDb: number          // 0.0 (default volume)
  },
  greetingMessage: string,        // Initial bot greeting
  fallbackMessage: string,        // Default fallback response
  transferMessage: string,        // Human transfer message
  goodbyeMessage: string,         // Call ending message
  script: string,                 // Bot conversation script
  conversationFlow: array,        // Conversation flow steps
  intents: array,                 // Recognized intents
  transferSettings: {             // Transfer configuration
    maxInteractions: number,      // Max bot interactions
    timeoutThreshold: number,     // Timeout in seconds
    transferKeywords: array,      // Keywords triggering transfer
    autoTransferOnSentiment: boolean,
    sentimentThreshold: number    // Sentiment threshold for transfer
  },
  analytics: {                    // Analytics configuration
    trackSentiment: boolean,
    trackKeywords: boolean,
    recordConversations: boolean
  },
  assignedAgents: array,          // Array of assigned agents
  metrics: {                      // Performance metrics
    totalCalls: number,
    successfulInteractions: number,
    transferredCalls: number,
    averageCallDuration: number,
    lastUsed: timestamp
  },
  version: string,                // Bot version
  createdBy: string,              // Creator identifier
  lastModifiedBy: string,         // Last modifier
  createdAt: timestamp,           // Creation timestamp
  updatedAt: timestamp            // Last update timestamp
}
```

#### **Static Methods**

##### **Bot.getCollection()**
```javascript
static getCollection()
```
**Returns**: Firebase Firestore collection reference
**Usage**: Access to the 'bots' collection

##### **Bot.findById(id)**
```javascript
static async findById(id: string): Promise<Bot | null>
```
**Parameters**:
- `id`: Bot UUID string
**Returns**: Bot instance or null if not found
**Example**:
```javascript
const bot = await Bot.findById('37e59cd8-99d1-4842-b12a-703ee98c76c2');
```

##### **Bot.getAllBots()**
```javascript
static async getAllBots(): Promise<Bot[]>
```
**Returns**: Array of all bots ordered by creation date
**Example**:
```javascript
const allBots = await Bot.getAllBots();
```

##### **Bot.findByStatus(isActive)**
```javascript
static async findByStatus(isActive: boolean): Promise<Bot[]>
```
**Parameters**:
- `isActive`: Boolean filter for active/inactive bots
**Returns**: Array of bots matching status

##### **Bot.findActiveByAgent(agentId)**
```javascript
static async findActiveByAgent(agentId: string): Promise<Bot | undefined>
```
**Parameters**:
- `agentId`: ViciDial agent ID
**Returns**: Active bot assigned to the agent

##### **Bot.findByAgent(agentId)**
```javascript
static async findByAgent(agentId: string): Promise<Bot[]>
```
**Parameters**:
- `agentId`: ViciDial agent ID
**Returns**: All bots assigned to the agent

#### **Instance Methods**

##### **save()**
```javascript
async save(): Promise<Bot>
```
**Purpose**: Save bot to Firebase Firestore
**Returns**: Bot instance
**Side Effects**: Updates `updatedAt` timestamp

##### **delete()**
```javascript
async delete(): Promise<boolean>
```
**Purpose**: Delete bot from Firebase
**Returns**: Success boolean

##### **assignToAgent(agentId, agentName)**
```javascript
async assignToAgent(agentId: string, agentName: string): Promise<Bot>
```
**Parameters**:
- `agentId`: ViciDial agent ID (e.g., '8025')
- `agentName`: Agent display name
**Purpose**: Assign bot to ViciDial agent
**Side Effects**: Updates assignedAgents array, saves to Firebase

##### **unassignFromAgent(agentId)**
```javascript
async unassignFromAgent(agentId: string): Promise<Bot>
```
**Parameters**:
- `agentId`: ViciDial agent ID
**Purpose**: Deactivate bot assignment from agent

##### **updateMetrics(callData)**
```javascript
async updateMetrics(callData: object): Promise<Bot>
```
**Parameters**:
```javascript
callData: {
  successful: boolean,
  transferred: boolean,
  duration: number  // in seconds
}
```
**Purpose**: Update bot performance metrics

#### **Virtual Properties**

##### **totalAssignedAgents**
```javascript
get totalAssignedAgents(): number
```
**Returns**: Count of active agent assignments

##### **successRate**
```javascript
get successRate(): string
```
**Returns**: Success rate percentage as string (e.g., "85.50")

##### **transferRate**
```javascript
get transferRate(): string
```
**Returns**: Transfer rate percentage as string

#### **Serialization Methods**

##### **toFirestore()**
```javascript
toFirestore(): object
```
**Returns**: Object without `id` field for Firestore storage

##### **toJSON()**
```javascript
toJSON(): object
```
**Returns**: Complete bot object with virtual properties

---

## Session Model API

### **Class: Session**
**File**: `src/models/Session.js`
**Purpose**: Firebase-based call session tracking and management

#### **Constructor**
```javascript
const session = new Session(data);
```

**Parameters:**
```javascript
{
  id?: string,                    // UUID (auto-generated)
  sessionId: string,              // Session identifier
  viciDialCallId: string,         // ViciDial call ID
  agentId: string,                // ViciDial agent ID
  agentName: string,              // Agent display name
  botId: string,                  // Associated bot ID
  botName: string,                // Bot display name
  callerPhone: string,            // Caller phone number
  callerName: string,             // Caller name (default: 'Unknown')
  leadId?: string,                // Lead ID (optional)
  campaign?: string,              // Campaign name (optional)
  status: string,                 // 'active' | 'transferred' | 'completed' | 'failed' | 'timeout'
  conversationHistory: array,     // Message history array
  currentStep: number,            // Current conversation step
  lastActivity: timestamp,        // Last activity timestamp
  transferredAt?: timestamp,      // Transfer timestamp
  transferReason?: string,        // Transfer reason
  transferredToAgent?: string,    // Target agent for transfer
  analytics: {                    // Call analytics
    totalMessages: number,
    botMessages: number,
    callerMessages: number,
    averageSentiment: number,
    intentsDetected: array,
    keywordsDetected: array,
    responseTime: {
      average: number,
      min: number,
      max: number
    }
  },
  recordings: array,              // Audio recording metadata
  errors: array,                  // Error log array
  startTime: timestamp,           // Call start time
  endTime?: timestamp,            // Call end time
  duration: number,               // Call duration in seconds
  createdAt: timestamp,           // Creation timestamp
  updatedAt: timestamp            // Last update timestamp
}
```

#### **Static Methods**

##### **Session.getCollection()**
```javascript
static getCollection()
```
**Returns**: Firebase Firestore collection reference for 'sessions'

##### **Session.findById(id)**
```javascript
static async findById(id: string): Promise<Session | null>
```
**Parameters**:
- `id`: Session UUID
**Returns**: Session instance or null

##### **Session.findBySessionId(sessionId)**
```javascript
static async findBySessionId(sessionId: string): Promise<Session | null>
```
**Parameters**:
- `sessionId`: Session identifier string
**Returns**: Session instance or null

##### **Session.findActiveByAgent(agentId)**
```javascript
static async findActiveByAgent(agentId: string): Promise<Session[]>
```
**Parameters**:
- `agentId`: ViciDial agent ID
**Returns**: Array of active sessions for the agent

#### **Instance Methods**

##### **save()**
```javascript
async save(): Promise<Session>
```
**Purpose**: Save session to Firebase
**Side Effects**: Updates `updatedAt` and `lastActivity` timestamps

##### **addMessage(speaker, message, additionalData)**
```javascript
async addMessage(
  speaker: 'bot' | 'caller',
  message: string,
  additionalData?: object
): Promise<Session>
```
**Parameters**:
- `speaker`: Message source ('bot' or 'caller')
- `message`: Message content
- `additionalData`: Optional metadata object
**Purpose**: Add message to conversation history
**Side Effects**: Updates analytics counters, saves to Firebase

**Example**:
```javascript
await session.addMessage('bot', 'Hello! How can I help you?', {
  audioGenerated: true,
  voice: 'en-US-Journey-D',
  sentiment: { score: 0.8, magnitude: 0.5 }
});
```

##### **updateSentiment(sentimentScore)**
```javascript
updateSentiment(sentimentScore: number): Session
```
**Parameters**:
- `sentimentScore`: Sentiment score (-1.0 to 1.0)
**Purpose**: Update rolling average sentiment
**Returns**: Session instance (chainable)

##### **transfer(reason, transferredToAgent)**
```javascript
async transfer(reason: string, transferredToAgent?: string): Promise<Session>
```
**Parameters**:
- `reason`: Transfer reason
- `transferredToAgent`: Optional target agent ID
**Purpose**: Mark session as transferred
**Side Effects**: Updates status, timestamps, saves to Firebase

##### **complete()**
```javascript
async complete(): Promise<Session>
```
**Purpose**: Mark session as completed
**Side Effects**: Sets status to 'completed', calculates duration

##### **fail(errorMessage)**
```javascript
async fail(errorMessage?: string): Promise<Session>
```
**Parameters**:
- `errorMessage`: Optional error description
**Purpose**: Mark session as failed
**Side Effects**: Adds error to errors array, sets status to 'failed'

##### **calculateDuration()**
```javascript
calculateDuration(): number
```
**Returns**: Duration in seconds between start and end time

#### **Properties**

##### **isActive**
```javascript
get isActive(): boolean
```
**Returns**: True if session status is 'active'

---

# 🔌 ViciDial API Integration

## **ViciDial API Client**
**Base URL**: `https://allegientlead.dialerhosting.com/agc/api.php`
**Authentication**: User/Password based
**Method**: HTTP GET with query parameters

### **Configuration**
```javascript
const viciDialConfig = {
  user: process.env.VICIDIAL_API_USER,      // '9999'
  pass: process.env.VICIDIAL_API_PASS,      // 'kljKDOOytr789'
  source: 'bot-system'
};
```

### **API Functions**

#### **Agent Status Change**
```javascript
const params = {
  source: 'bot-system',
  function: 'agent_status_change',
  user: '9999',
  pass: 'kljKDOOytr789',
  agent_user: '8025',
  stage: 'LOGIN' | 'LOGOUT' | 'READY' | 'PAUSED'
};
```

**Usage Example**:
```javascript
// Login agent
const loginParams = {
  source: 'bot-system',
  function: 'agent_status_change',
  user: '9999',
  pass: 'kljKDOOytr789',
  agent_user: '8025',
  stage: 'LOGIN'
};

const response = await axios.get(apiUrl, { params: loginParams });
```

#### **Agent Status Check**
```javascript
const params = {
  source: 'bot-system',
  function: 'agent_status',
  user: '9999',
  pass: 'kljKDOOytr789',
  agent_user: '8025'
};
```

#### **Agent Monitor**
```javascript
const params = {
  source: 'bot-system',
  function: 'agent_monitor_start',
  user: '9999',
  pass: 'kljKDOOytr789',
  agent_user: '8025',
  monitor_type: 'LISTEN'
};
```

### **Response Handling**
ViciDial API responses are typically:
- **Success**: Contains success indicators or data
- **Empty**: May indicate success in some cases
- **Error**: HTTP error codes or error messages

**Example Response Handler**:
```javascript
async function callViciDialAPI(params) {
  try {
    const response = await axios.get(apiUrl, { 
      params,
      timeout: 10000 
    });
    
    if (response.status === 200) {
      const data = response.data;
      if (data && data.includes('SUCCESS')) {
        return { success: true, data };
      } else if (data === '' || !data) {
        // Empty response may indicate success
        return { success: true, data: 'Empty response' };
      }
    }
    
    return { success: false, data: response.data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

---

# 🔊 Google Cloud TTS API

## **Text-to-Speech Client**
**Service**: Google Cloud Text-to-Speech API
**Project**: voicebotai-39243
**Authentication**: Service Account JSON key

### **Client Initialization**
```javascript
const textToSpeech = require('@google-cloud/text-to-speech');

const client = new textToSpeech.TextToSpeechClient({
  keyFilename: './google-cloud-key.json',
  projectId: process.env.GOOGLE_CLOUD_PROJECT_ID
});
```

### **Speech Synthesis**

#### **Basic Request**
```javascript
const request = {
  input: { text: "Hello! Thank you for calling." },
  voice: {
    languageCode: 'en-US',
    name: 'en-US-Journey-D',
    ssmlGender: 'FEMALE'
  },
  audioConfig: { 
    audioEncoding: 'MP3',
    speakingRate: 1.0,
    pitch: 0.0,
    volumeGainDb: 0.0
  }
};

const [response] = await client.synthesizeSpeech(request);
```

#### **Advanced SSML Support**
```javascript
const request = {
  input: { 
    ssml: `
      <speak>
        Hello <break time="0.5s"/> and welcome to our service.
        <emphasis level="moderate">How can I help you today?</emphasis>
      </speak>
    `
  },
  voice: {
    languageCode: 'en-US',
    name: 'en-US-Journey-D',
    ssmlGender: 'FEMALE'
  },
  audioConfig: { audioEncoding: 'MP3' }
};
```

#### **Voice Options**
**Available Voices**:
- `en-US-Journey-D`: Natural female voice (recommended)
- `en-US-Journey-F`: Natural male voice
- `en-US-Standard-A`: Standard female voice
- `en-US-Standard-B`: Standard male voice
- `en-US-Wavenet-*`: High-quality voices

#### **Audio Configuration**
```javascript
audioConfig: {
  audioEncoding: 'MP3' | 'LINEAR16' | 'OGG_OPUS',
  speakingRate: number,    // 0.25 to 4.0 (1.0 = normal)
  pitch: number,           // -20.0 to 20.0 (0.0 = default)
  volumeGainDb: number,    // -96.0 to 16.0 (0.0 = default)
  sampleRateHertz: number  // Sample rate in Hz
}
```

### **Audio File Management**
```javascript
// Save audio to file
const fs = require('fs');

async function generateAndSaveAudio(text, filename) {
  const [response] = await client.synthesizeSpeech(request);
  
  fs.writeFileSync(filename, response.audioContent, 'binary');
  
  return {
    filename,
    size: response.audioContent.length,
    format: 'MP3'
  };
}
```

---

# 🔥 Firebase API Operations

## **Firebase Admin SDK**
**Service**: Firebase Firestore
**Project**: vicidial-bot-system
**Authentication**: Service Account credentials

### **Initialization**
```javascript
const admin = require('firebase-admin');

const firebaseConfig = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  privateKeyId: process.env.FIREBASE_PRIVATE_KEY_ID,
  privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  clientId: process.env.FIREBASE_CLIENT_ID
};

admin.initializeApp({
  credential: admin.credential.cert(firebaseConfig),
  projectId: firebaseConfig.projectId
});
```

### **Firestore Operations**

#### **Collection References**
```javascript
const botsCollection = admin.firestore().collection('bots');
const sessionsCollection = admin.firestore().collection('sessions');
```

#### **Document Operations**
```javascript
// Create/Update Document
await botsCollection.doc(botId).set(botData);

// Get Document
const doc = await botsCollection.doc(botId).get();
const data = doc.exists ? doc.data() : null;

// Query Documents
const snapshot = await botsCollection
  .where('isActive', '==', true)
  .orderBy('createdAt', 'desc')
  .get();

const bots = snapshot.docs.map(doc => ({
  id: doc.id,
  ...doc.data()
}));

// Delete Document
await botsCollection.doc(botId).delete();
```

#### **Timestamps**
```javascript
// Server timestamp
const timestamp = admin.firestore.Timestamp.now();

// Custom timestamp
const customTime = admin.firestore.Timestamp.fromDate(new Date());
```

#### **Batch Operations**
```javascript
const batch = admin.firestore().batch();

batch.set(botsCollection.doc(botId1), botData1);
batch.update(botsCollection.doc(botId2), { isActive: false });
batch.delete(botsCollection.doc(botId3));

await batch.commit();
```

---

# ⚙️ Core Functions & Methods

## **Bot Management Functions**

### **createBot(botData)**
```javascript
async function createBot(botData) {
  try {
    const bot = new Bot(botData);
    await bot.save();
    
    console.log(`Bot created: ${bot.id}`);
    return bot;
  } catch (error) {
    throw new Error(`Bot creation failed: ${error.message}`);
  }
}
```

### **assignBotToAgent(botId, agentId, agentName)**
```javascript
async function assignBotToAgent(botId, agentId, agentName) {
  const bot = await Bot.findById(botId);
  if (!bot) throw new Error('Bot not found');
  
  await bot.assignToAgent(agentId, agentName);
  return bot;
}
```

## **Agent Management Functions**

### **loginAgent(agentId, credentials)**
```javascript
async function loginAgent(agentId, credentials = {}) {
  const params = {
    source: 'bot-system',
    function: 'agent_status_change',
    user: process.env.VICIDIAL_API_USER,
    pass: process.env.VICIDIAL_API_PASS,
    agent_user: agentId,
    stage: 'LOGIN',
    ...credentials
  };
  
  const response = await axios.get(viciDialApiUrl, { params });
  return response;
}
```

### **setAgentReady(agentId)**
```javascript
async function setAgentReady(agentId) {
  const params = {
    source: 'bot-system',
    function: 'agent_status_change',
    user: process.env.VICIDIAL_API_USER,
    pass: process.env.VICIDIAL_API_PASS,
    agent_user: agentId,
    stage: 'READY'
  };
  
  const response = await axios.get(viciDialApiUrl, { params });
  return response;
}
```

## **Session Management Functions**

### **createCallSession(callData)**
```javascript
async function createCallSession(callData) {
  const session = new Session({
    sessionId: `session-${Date.now()}`,
    viciDialCallId: callData.callId,
    agentId: callData.agentId,
    botId: callData.botId,
    callerPhone: callData.phone,
    callerName: callData.name || 'Unknown',
    status: 'active'
  });
  
  await session.save();
  return session;
}
```

### **processCallMessage(sessionId, speaker, message, metadata)**
```javascript
async function processCallMessage(sessionId, speaker, message, metadata = {}) {
  const session = await Session.findBySessionId(sessionId);
  if (!session) throw new Error('Session not found');
  
  await session.addMessage(speaker, message, metadata);
  
  // Generate TTS for bot messages
  if (speaker === 'bot') {
    const audioData = await generateTTSAudio(message);
    metadata.audioGenerated = true;
    metadata.audioSize = audioData.length;
  }
  
  return session;
}
```

## **TTS Generation Functions**

### **generateTTSAudio(text, voiceConfig)**
```javascript
async function generateTTSAudio(text, voiceConfig = {}) {
  const client = new textToSpeech.TextToSpeechClient({
    keyFilename: './google-cloud-key.json'
  });
  
  const request = {
    input: { text },
    voice: {
      languageCode: voiceConfig.languageCode || 'en-US',
      name: voiceConfig.voice || 'en-US-Journey-D',
      ssmlGender: voiceConfig.gender || 'FEMALE'
    },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: voiceConfig.speed || 1.0,
      pitch: voiceConfig.pitch || 0.0
    }
  };
  
  const [response] = await client.synthesizeSpeech(request);
  return response.audioContent;
}
```

---

# 📜 Automation Scripts API

## **Main Automation Script**
**File**: `auto-login-bot-ready.js`

### **autoLoginAndAssignBot()**
```javascript
async function autoLoginAndAssignBot() {
  // 1. Clear existing sessions
  await logoutAgent('8025');
  
  // 2. Login agent with multiple methods
  const loginResult = await attemptAgentLogin('8025', [
    { method: 'withPhone', credentials: { phone_login: '8025', phone_pass: '8025' } },
    { method: 'basic', credentials: {} },
    { method: 'force', function: 'force_agent_status_change' }
  ]);
  
  // 3. Set agent to READY
  const readyResult = await setAgentReady('8025');
  
  // 4. Assign bot to agent
  const bot = await ensureBotExists();
  await bot.assignToAgent('8025', 'AI Agent 8025');
  
  // 5. Configure monitoring
  await enableAgentMonitoring('8025');
  
  return {
    loginSuccess: loginResult.success,
    readySuccess: readyResult.success,
    botAssigned: true,
    botId: bot.id
  };
}
```

## **System Testing Script**
**File**: `test-complete-system.js`

### **testCompleteSystem()**
```javascript
async function testCompleteSystem() {
  const testResults = {
    firebase: await testFirebaseConnection(),
    googleTTS: await testGoogleCloudTTS(),
    botModel: await testBotModel(),
    sessionModel: await testSessionModel(),
    viciDialAPI: await testViciDialAPI(),
    agentStatus: await testAgentStatus('8025'),
    endToEnd: await testEndToEndSimulation()
  };
  
  const successRate = calculateSuccessRate(testResults);
  return { testResults, successRate };
}
```

### **Individual Test Functions**

#### **testFirebaseConnection()**
```javascript
async function testFirebaseConnection() {
  try {
    const testDoc = admin.firestore().collection('system_test').doc('test');
    await testDoc.set({ timestamp: admin.firestore.Timestamp.now() });
    
    const doc = await testDoc.get();
    await testDoc.delete();
    
    return doc.exists;
  } catch (error) {
    return false;
  }
}
```

#### **testGoogleCloudTTS()**
```javascript
async function testGoogleCloudTTS() {
  try {
    const client = new textToSpeech.TextToSpeechClient({
      keyFilename: './google-cloud-key.json'
    });
    
    const [response] = await client.synthesizeSpeech({
      input: { text: "Test audio generation" },
      voice: { languageCode: 'en-US', name: 'en-US-Journey-D' },
      audioConfig: { audioEncoding: 'MP3' }
    });
    
    return response.audioContent && response.audioContent.length > 0;
  } catch (error) {
    return false;
  }
}
```

#### **testEndToEndSimulation()**
```javascript
async function testEndToEndSimulation() {
  try {
    // Create simulation session
    const session = new Session({
      sessionId: `sim-${Date.now()}`,
      viciDialCallId: `test-call-${Date.now()}`,
      agentId: '8025',
      botId: 'test-bot',
      callerPhone: '+1555123456',
      status: 'active'
    });
    
    await session.save();
    
    // Simulate conversation
    await session.addMessage('bot', 'Hello! Thank you for calling.', {
      audioGenerated: true,
      voice: 'en-US-Journey-D'
    });
    
    await session.addMessage('caller', 'Hi there!', {
      transcribed: true
    });
    
    // Complete session
    await session.complete();
    
    return session.conversationHistory.length === 2;
  } catch (error) {
    return false;
  }
}
```

---

# 🔍 Error Handling & Logging

## **Error Types**

### **FirebaseError**
```javascript
class FirebaseError extends Error {
  constructor(message, operation, data) {
    super(message);
    this.name = 'FirebaseError';
    this.operation = operation;
    this.data = data;
  }
}
```

### **ViciDialAPIError**
```javascript
class ViciDialAPIError extends Error {
  constructor(message, endpoint, params, response) {
    super(message);
    this.name = 'ViciDialAPIError';
    this.endpoint = endpoint;
    this.params = params;
    this.response = response;
  }
}
```

### **TTSError**
```javascript
class TTSError extends Error {
  constructor(message, text, config) {
    super(message);
    this.name = 'TTSError';
    this.text = text;
    this.config = config;
  }
}
```

## **Error Handling Patterns**

### **API Call Wrapper**
```javascript
async function safeAPICall(operation, params) {
  try {
    const result = await operation(params);
    return { success: true, data: result };
  } catch (error) {
    console.error(`API call failed: ${error.message}`, {
      operation: operation.name,
      params,
      stack: error.stack
    });
    
    return { 
      success: false, 
      error: error.message,
      type: error.constructor.name
    };
  }
}
```

### **Firebase Operation Wrapper**
```javascript
async function safeFirebaseOperation(operation, context) {
  try {
    const result = await operation();
    return { success: true, data: result };
  } catch (error) {
    if (error.code === 7) { // PERMISSION_DENIED
      throw new FirebaseError('Permission denied', context, error);
    }
    throw error;
  }
}
```

## **Logging Configuration**

### **Log Levels**
```javascript
const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};
```

### **Logger Implementation**
```javascript
class Logger {
  constructor(level = 'INFO') {
    this.level = LOG_LEVELS[level] || LOG_LEVELS.INFO;
  }
  
  error(message, data = {}) {
    if (this.level >= LOG_LEVELS.ERROR) {
      console.error(`[ERROR] ${new Date().toISOString()}: ${message}`, data);
    }
  }
  
  warn(message, data = {}) {
    if (this.level >= LOG_LEVELS.WARN) {
      console.warn(`[WARN] ${new Date().toISOString()}: ${message}`, data);
    }
  }
  
  info(message, data = {}) {
    if (this.level >= LOG_LEVELS.INFO) {
      console.info(`[INFO] ${new Date().toISOString()}: ${message}`, data);
    }
  }
  
  debug(message, data = {}) {
    if (this.level >= LOG_LEVELS.DEBUG) {
      console.debug(`[DEBUG] ${new Date().toISOString()}: ${message}`, data);
    }
  }
}

const logger = new Logger(process.env.LOG_LEVEL);
```

---

# 🗄️ Database Schema

## **Firebase Collections**

### **bots Collection**
```javascript
{
  // Document ID: Bot UUID
  "37e59cd8-99d1-4842-b12a-703ee98c76c2": {
    name: "Sales Assistant Bot",
    description: "AI-powered sales assistant",
    isActive: true,
    language: "en",
    voice: {
      provider: "googlecloud",
      voice: "en-US-Journey-D",
      speed: 1.0,
      pitch: 0.0,
      volumeGainDb: 0.0
    },
    greetingMessage: "Hello! Thank you for calling...",
    fallbackMessage: "I'm sorry, I didn't understand...",
    transferMessage: "Let me transfer you to a specialist...",
    goodbyeMessage: "Thank you for your call...",
    script: "Conversation script content",
    conversationFlow: [
      {
        step: "greeting",
        message: "Hello! Thank you for calling...",
        nextStep: "get_name",
        timeout: 10
      }
    ],
    intents: ["greeting", "qualification", "objection"],
    transferSettings: {
      maxInteractions: 10,
      timeoutThreshold: 300,
      transferKeywords: ["human", "agent", "representative"],
      autoTransferOnSentiment: true,
      sentimentThreshold: -0.6
    },
    analytics: {
      trackSentiment: true,
      trackKeywords: true,
      recordConversations: false
    },
    assignedAgents: [
      {
        agentId: "8025",
        agentName: "AI Agent 8025",
        assignedAt: "2025-08-12T17:30:00.000Z",
        isActive: true
      }
    ],
    metrics: {
      totalCalls: 0,
      successfulInteractions: 0,
      transferredCalls: 0,
      averageCallDuration: 0,
      lastUsed: null
    },
    version: "1.0.0",
    createdBy: "system",
    lastModifiedBy: null,
    createdAt: "2025-08-12T17:30:00.000Z",
    updatedAt: "2025-08-12T17:30:00.000Z"
  }
}
```

### **sessions Collection**
```javascript
{
  // Document ID: Session UUID
  "1f4170ce-ec62-4ec4-868b-33722ab80273": {
    sessionId: "simulation-1691857800000",
    viciDialCallId: "sim-call-1691857800000",
    agentId: "8025",
    agentName: "AI Agent 8025",
    botId: "37e59cd8-99d1-4842-b12a-703ee98c76c2",
    botName: "Sales Assistant Bot",
    callerPhone: "+1555123456",
    callerName: "John Smith",
    leadId: null,
    campaign: null,
    status: "completed",
    conversationHistory: [
      {
        speaker: "bot",
        message: "Hello! Thank you for calling...",
        timestamp: "2025-08-12T17:30:00.000Z",
        audioGenerated: true,
        voice: "en-US-Journey-D",
        audioSize: 25344
      },
      {
        speaker: "caller",
        message: "Hi Sarah, my name is John.",
        timestamp: "2025-08-12T17:30:15.000Z",
        transcribed: true,
        confidence: 0.95,
        sentiment: {
          score: 0.2,
          magnitude: 0.8
        }
      }
    ],
    currentStep: 2,
    lastActivity: "2025-08-12T17:30:45.000Z",
    transferredAt: null,
    transferReason: null,
    transferredToAgent: null,
    analytics: {
      totalMessages: 2,
      botMessages: 1,
      callerMessages: 1,
      averageSentiment: 0.2,
      intentsDetected: ["greeting"],
      keywordsDetected: ["name"],
      responseTime: {
        average: 1.2,
        min: 0.8,
        max: 1.6
      }
    },
    recordings: [],
    errors: [],
    startTime: "2025-08-12T17:30:00.000Z",
    endTime: "2025-08-12T17:30:45.000Z",
    duration: 45,
    createdAt: "2025-08-12T17:30:00.000Z",
    updatedAt: "2025-08-12T17:30:45.000Z"
  }
}
```

## **Index Configuration**

### **Recommended Firestore Indexes**
```javascript
// bots collection
{
  fields: ["isActive", "createdAt"],
  order: "DESC"
}

// sessions collection
{
  fields: ["agentId", "status"],
  order: "DESC"
}

{
  fields: ["status", "startTime"],
  order: "DESC"
}
```

---

# ⚙️ Environment Configuration

## **Required Environment Variables**

### **.env File Structure**
```bash
# Server Configuration
PORT=3001
NODE_ENV=development

# Firebase Configuration
FIREBASE_PROJECT_ID=vicidial-bot-system
FIREBASE_PRIVATE_KEY_ID=343e699e905e9a86f3ea2c6e35fa0d415c7b7972
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@vicidial-bot-system.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=108619055681449483773

# ViciDial API Configuration
VICIDIAL_API_BASE_URL=https://allegientlead.dialerhosting.com/agc
VICIDIAL_API_URL=https://allegientlead.dialerhosting.com/agc/api.php
VICIDIAL_API_USER=9999
VICIDIAL_API_PASS=kljKDOOytr789
VICIDIAL_SOURCE=bot-system

# Google Cloud Configuration
GOOGLE_CLOUD_PROJECT_ID=voicebotai-39243
GOOGLE_CLOUD_KEY_FILE=./google-cloud-key.json

# JWT Configuration
JWT_SECRET=your-jwt-secret-key-here
JWT_EXPIRES_IN=24h

# Audio & Recording Configuration
AUDIO_STORAGE_PATH=./uploads/audio
MAX_RECORDING_SIZE=50MB

# Real-time Configuration
SOCKET_CORS_ORIGIN=http://localhost:3000

# Logging Configuration
LOG_LEVEL=info
LOG_FILE=./logs/app.log

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### **Configuration Validation**
```javascript
function validateEnvironment() {
  const required = [
    'FIREBASE_PROJECT_ID',
    'FIREBASE_PRIVATE_KEY',
    'FIREBASE_CLIENT_EMAIL',
    'VICIDIAL_API_USER',
    'VICIDIAL_API_PASS',
    'GOOGLE_CLOUD_PROJECT_ID'
  ];
  
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  
  console.log('✅ Environment validation passed');
}
```

---

# 🧪 Testing & Debugging

## **Test Suites**

### **Unit Tests**
```javascript
// Test Bot Model
describe('Bot Model', () => {
  test('should create bot with valid data', async () => {
    const botData = {
      name: 'Test Bot',
      description: 'Test bot description',
      isActive: true
    };
    
    const bot = new Bot(botData);
    await bot.save();
    
    expect(bot.id).toBeDefined();
    expect(bot.name).toBe('Test Bot');
  });
  
  test('should assign bot to agent', async () => {
    const bot = new Bot({ name: 'Test Bot' });
    await bot.save();
    
    await bot.assignToAgent('8025', 'Test Agent');
    
    expect(bot.assignedAgents).toHaveLength(1);
    expect(bot.assignedAgents[0].agentId).toBe('8025');
  });
});
```

### **Integration Tests**
```javascript
describe('ViciDial Integration', () => {
  test('should login agent successfully', async () => {
    const result = await loginAgent('8025');
    
    expect(result.success).toBe(true);
  });
  
  test('should generate TTS audio', async () => {
    const audio = await generateTTSAudio('Test message');
    
    expect(audio).toBeDefined();
    expect(audio.length).toBeGreaterThan(0);
  });
});
```

## **Debugging Tools**

### **Debug Mode**
```javascript
const DEBUG = process.env.NODE_ENV === 'development';

function debugLog(message, data = {}) {
  if (DEBUG) {
    console.log(`[DEBUG] ${message}`, data);
  }
}
```

### **Performance Monitoring**
```javascript
function performanceTimer(label) {
  const startTime = process.hrtime.bigint();
  
  return {
    end: () => {
      const endTime = process.hrtime.bigint();
      const duration = Number(endTime - startTime) / 1000000; // ms
      console.log(`${label}: ${duration.toFixed(2)}ms`);
      return duration;
    }
  };
}

// Usage
const timer = performanceTimer('Firebase Operation');
await bot.save();
timer.end();
```

### **Memory Usage Monitoring**
```javascript
function logMemoryUsage() {
  const used = process.memoryUsage();
  console.log('Memory Usage:');
  for (let key in used) {
    console.log(`${key}: ${Math.round(used[key] / 1024 / 1024 * 100) / 100} MB`);
  }
}
```

---

## 🎯 Development Workflow

### **Development Commands**
```bash
# Start development environment
node auto-login-bot-ready.js

# Run comprehensive tests
node test-complete-system.js

# Individual component testing
node test-firebase.js
node test-google-tts.js
node test-agent-simple.js

# Create new bot
node create-bot-agent.js

# Manual agent login
node login-agent-8025.js
```

### **Code Structure Best Practices**

#### **Model Classes**
- Use class-based models with static and instance methods
- Implement proper error handling
- Use Firebase timestamps consistently
- Validate data before operations

#### **API Integration**
- Use async/await pattern
- Implement retry logic for external APIs
- Handle empty responses appropriately
- Log all API interactions

#### **Error Handling**
- Create custom error types
- Use try-catch blocks consistently
- Log errors with context
- Return structured error responses

---

**🎉 This developer guide provides complete API reference and technical implementation details for the ViciDial AI Bot System!**
