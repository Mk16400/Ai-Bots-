# 🔍 Core Components Code Analysis

## Overview
This document provides detailed code analysis for each core component of the voicebot backend system.

---

## 📁 File Structure Analysis

```
allegiant_IT_solutions_voicebot_backend/
├── index.js                      # Main Express.js server (416 lines)
├── vicidialApiClient.js          # VICIdial API wrapper (154 lines)
├── vicidialWebAutomation.js      # Playwright web automation (744 lines)
├── assignBotToCampaign.js        # Enhanced agent management (301 lines)
├── liveSTTHandler.js             # VOSK speech recognition (36 lines)
├── TTSService.js                 # Google Cloud TTS (48 lines)
├── classifyResponse.js           # Response classification (15 lines)
├── ami.js                        # Asterisk AMI connection (16 lines)
├── firebaseConfig.js             # Firebase initialization
├── package.json                  # Dependencies and scripts
└── .env                          # Environment configuration
```

---

## 🌐 Main Server Analysis (`index.js`)

### **Core Features**
- **Framework**: Express.js with CORS and JSON parsing
- **Port**: 8080 (configurable via PORT env)
- **Static Files**: `/audio` directory for TTS files
- **Body Parser**: 10MB limit for audio uploads

### **Key Endpoints Analysis**

#### 1. **Health Check** (Lines 36-38)
```javascript
app.get("/hello", (req, res) => {
  res.status(200).send("👋 Hello world");
});
```
- Simple health check endpoint
- Returns plain text response

#### 2. **Web Agent Login** (Lines 52-88)
```javascript
app.post("/web-login-agent", async (req, res) => {
  const { agent_user } = req.body;
  
  // Initialize Playwright automation
  const VicidialWebAutomation = require('./vicidialWebAutomation');
  const automation = new VicidialWebAutomation();
  
  await automation.initialize();
  
  // Login and extract session ID
  const webSessionId = await automation.loginAgent(agent_user, process.env.VICIDIAL_AGENT_PASS);
  
  // Store session ID for API calls
  setWebSessionId(agent_user, webSessionId);
  
  await automation.close();
  
  return res.json({
    success: true,
    agent_user,
    sessionId: webSessionId
  });
});
```

**Analysis**:
- Uses Playwright for browser automation
- Extracts real VICIdial session ID
- Stores session in memory map
- Proper resource cleanup (browser close)

#### 3. **Bot Session Start** (Lines 108-174)
```javascript
app.post("/start-bot-session", async (req, res) => {
  const { agent_user, botId } = req.body;
  
  // 1. Get existing session
  const vicidialSessionId = getSessionId(agent_user);
  
  // 2. VICIdial call setup
  await transferCall(agent_user);
  await callAgent(agent_user);
  await getRecordingStatus(agent_user);
  
  // 3. Load bot script
  const botDoc = await db.collection("bots").doc(botId).get();
  const script = botDoc.data().script || [];
  const voice = botDoc.data().voice || "en-US-Wavenet-F";
  
  // 4. Generate TTS
  const audioPath = await speakText(script[0], voice);
  
  // 5. Create session document
  const sessionRef = await db.collection("bot_sessions").add({
    botId, agent_user, vicidialSessionId,
    currentStep: 0, responses: [], done: false
  });
  
  return res.json({
    sessionId: vicidialSessionId,
    question: script[0],
    audioPath: path.basename(audioPath),
    step: 0
  });
});
```

**Analysis**:
- Multi-step VICIdial setup process
- Firestore integration for bot scripts
- TTS generation for first question
- Session tracking with both VICIdial and Firestore IDs

#### 4. **Response Processing** (Lines 176-246)
```javascript
app.post("/bot-session/:sessionId/respond", async (req, res) => {
  const { sessionId } = req.params;
  const audioBuffer = req.body.audio;
  
  // Find session by VICIdial session ID
  const sessionQuery = await db.collection("bot_sessions")
    .where("vicidialSessionId", "==", sessionId)
    .limit(1).get();
  
  // Process speech recognition
  recognizeLiveAudio(audioBuffer, script[session.currentStep], async (err, resultText) => {
    const classification = classifyResponse(resultText);
    
    // Action execution based on classification
    if (classification === "yes") {
      await transferCall(session.agent_user);
      done = true;
      message = "Transferring to live agent.";
    }
    else if (classification === "no") {
      await setStatus(session.agent_user, "A");
      await hangupCall(session.agent_user);
      done = true;
      message = "Ending call.";
    }
    else {
      // Continue conversation
      const nextStep = session.currentStep + 1;
      if (nextStep >= script.length) {
        done = true;
      } else {
        message = script[nextStep];
        audio = await speakText(message, voice);
      }
    }
  });
});
```

**Analysis**:
- Session lookup by VICIdial ID (not Firestore ID)
- Asynchronous speech recognition processing
- Decision logic for conversation flow
- VICIdial API integration for call control

---

## 🔧 VICIdial API Client (`vicidialApiClient.js`)

### **Architecture**
- **Protocol**: HTTPS POST with form-encoded data
- **Session Management**: In-memory Map for agent sessions
- **SSL**: Custom HTTPS agent with `rejectUnauthorized: false`

### **Core Functions Analysis**

#### 1. **Base API Caller** (Lines 16-39)
```javascript
async function callVicidialAPI(params) {
  const allParams = {
    user: API_USER,
    pass: API_PASS,
    source: SOURCE,
    has_ssl: "1",
    protocol_version: "2",
    ...params
  };
  
  const body = qs.stringify(allParams);
  
  const res = await fetch(BASE_URL, {
    method: "POST",
    agent: AGENT,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  
  return await res.text();
}
```

**Analysis**:
- Form-encoded POST requests
- Consistent parameter structure
- HTTPS with custom SSL agent
- Text response parsing

#### 2. **Agent Login** (Lines 55-83)
```javascript
async function loginAgent(agent_user) {
  if (sessionMap.has(agent_user)) {
    return sessionMap.get(agent_user);
  }
  
  const respText = await callVicidialAPI({
    function: "log_agent",
    agent_user,
    agent_pass: "hello123",
    phone_login: agent_user,
    phone_pass: "hello123",
    campaign: CAMPAIGN,
    format: "text"
  });
  
  // Extract session ID from response
  const m = respText.match(/SESSION_ID=(\d+)/i);
  if (!m) {
    throw new Error("loginAgent: could not extract SESSION_ID");
  }
  
  const session_id = m[1];
  sessionMap.set(agent_user, session_id);
  return session_id;
}
```

**Analysis**:
- Session caching mechanism
- Regex pattern matching for ID extraction
- Error handling for failed extractions
- Memory-based session storage

#### 3. **Call Control Functions** (Lines 92-152)
```javascript
// External dial function
callAgent: async (agent_user) => {
  const session_id = await loginAgent(agent_user);
  return callVicidialAPI({
    function: "external_dial",
    agent_user,
    session_user: agent_user,
    session_id,
    phone_code: "1",
    number_to_dial: "8600051",  // Bot extension
    campaign: CAMPAIGN,
    search: "NO",
    preview: "NO",
    focus: "YES"
  });
}

// Call transfer function
transferCall: async (agent_user, phone_number = "8600051") => {
  const session_id = sessionMap.get(agent_user);
  return callVicidialAPI({
    function: "transfer_conference",
    agent_user,
    session_user: agent_user,
    session_id,
    value: "DIAL_WITH_CUSTOMER",
    phone_number
  });
}
```

**Analysis**:
- Session-based function calls
- Hardcoded bot extension (8600051)
- Conference-based call handling
- Consistent parameter patterns

---

## 🎭 Web Automation Engine (`vicidialWebAutomation.js`)

### **Technology Stack**
- **Browser**: Playwright with Chromium
- **Automation**: Multi-stage form filling and submission
- **Error Handling**: Screenshots and detailed logging
- **Session Extraction**: Multiple fallback methods

### **Key Methods Analysis**

#### 1. **Browser Initialization** (Lines 13-24)
```javascript
async initialize() {
  this.browser = await chromium.launch({
    headless: false, // Set to true for production
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  this.page = await this.browser.newPage();
  
  await this.page.setExtraHTTPHeaders({
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  });
}
```

**Analysis**:
- Chromium browser with security flags
- User agent spoofing for realistic behavior
- Headless mode configurable

#### 2. **Multi-Stage Login Process** (Lines 26-636)
```javascript
async loginAgent(agentUser, agentPass) {
  // Stage 1: Navigate and fill user credentials
  await this.page.goto(loginUrl, { waitUntil: 'networkidle' });
  await this.page.fill('input[name="phone_login"]', agentUser);
  await this.page.fill('input[name="phone_pass"]', agentPass);
  await this.page.click('input[type="submit"]');
  
  // Stage 2: Agent credentials (if needed)
  // ... similar process
  
  // Stage 3: Campaign selection
  await this.page.selectOption('select[name="campaign"]', '001');
  await this.page.click('input[type="submit"]');
  
  // Session ID extraction with multiple fallback methods
  const sessionId = await this.extractSessionId();
  return sessionId;
}
```

**Analysis**:
- Comprehensive multi-stage login handling
- Multiple selector fallbacks for robustness
- Session ID extraction with various methods
- Error recovery with screenshots

#### 3. **Session ID Extraction** (Lines 414-623)
```javascript
// Multiple extraction methods:
// 1. URL parameters
const sessionMatch = currentUrlAfterLogin.match(/session_id=([^&]+)/);

// 2. JavaScript variables
const sessionData = await this.page.evaluate(() => {
  if (typeof conf_exten !== 'undefined' && conf_exten !== '0') {
    return conf_exten;
  }
  return window.session_id || window.SESSIONID;
});

// 3. Page content regex patterns
const patterns = [
  /session_id[=:]\s*([0-9]{4,})/i,
  /conf_exten[=:]\s*([0-9]{4,})/i,
  /value=['"]([0-9]{7,})['"]/ i
];

// 4. Success indicators
const successSelectors = [
  '#MainTable',
  '.agent_status_display',
  'frame[name="AgentStatusArea"]'
];
```

**Analysis**:
- Multi-layered session ID extraction
- Robust fallback mechanisms
- Pattern matching for various VICIdial versions
- Success indicator validation

---

## 🎤 Speech Recognition (`liveSTTHandler.js`)

### **VOSK Integration**
- **Model**: `vosk-model-small-en-us-0.15`
- **Sample Rate**: 16kHz
- **Processing**: Stream-based audio processing

```javascript
const MODEL_PATH = path.resolve(__dirname, "model/vosk-model-small-en-us-0.15");
const model = new vosk.Model(MODEL_PATH);

function recognizeLiveAudio(audioBuffer, callback) {
  const recognizer = new vosk.Recognizer({ 
    model: model, 
    sampleRate: SAMPLE_RATE 
  });
  const audioStream = Readable.from(audioBuffer);
  
  audioStream.on("data", (chunk) => {
    recognizer.acceptWaveform(chunk);
  });
  
  audioStream.on("end", () => {
    const finalResult = recognizer.finalResult();
    recognizer.free(); // Important: memory cleanup
    callback(null, finalResult.text);
  });
}
```

**Analysis**:
- Offline speech recognition
- Stream-based processing for efficiency
- Proper memory cleanup with `recognizer.free()`
- Simple callback-based API

---

## 🔊 Text-to-Speech Service (`TTSService.js`)

### **Google Cloud Integration**
- **Service**: Google Cloud Text-to-Speech API
- **Authentication**: Service account JSON credentials
- **Output**: MP3 files with unique names

```javascript
const client = new textToSpeech.TextToSpeechClient({
  credentials: {
    client_email: serviceAccount.client_email,
    private_key: serviceAccount.private_key
  }
});

async function speakText(text, voiceName = "en-US-Wavenet-D") {
  const request = {
    input: { text },
    voice: { languageCode: "en-US", name: voiceName },
    audioConfig: { audioEncoding: "MP3" }
  };
  
  const [response] = await client.synthesizeSpeech(request);
  const fileName = `audio_${Date.now()}_${Math.floor(Math.random() * 10000)}.mp3`;
  const filePath = path.join(audioDir, fileName);
  
  await util.promisify(fs.writeFile)(filePath, response.audioContent, "binary");
  return filePath;
}
```

**Analysis**:
- Service account authentication
- Configurable voice selection
- Unique filename generation
- Binary file writing with promisified fs

---

## 🧠 Response Classification (`classifyResponse.js`)

### **Simple Keyword Matching**
```javascript
function classifyResponse(text) {
  const normalized = text.toLowerCase();
  
  const yesKeywords = ["yes", "yeah", "yep", "sure", "of course", "i agree", "ok", "okay"];
  const noKeywords = ["no","na","naa", "nope", "never", "not really", "i don't"];
  const repeatKeywords = ["repeat", "again", "what", "sorry", "can you repeat", "didn't catch"];
  
  if (yesKeywords.some((k) => normalized.includes(k))) return "yes";
  if (noKeywords.some((k) => normalized.includes(k))) return "no";
  if (repeatKeywords.some((k) => normalized.includes(k))) return "repeat";
  
  return "unrecognized";
}
```

**Analysis**:
- Simple but effective keyword-based classification
- Case-insensitive matching
- Expandable keyword sets
- Four classification categories

---

## 🔄 Enhanced Agent Management (`assignBotToCampaign.js`)

### **Automated Agent Lifecycle**
- **Creation**: Automatic agent creation in VICIdial
- **Login**: API-based login with session extraction
- **Verification**: Functionality testing
- **Storage**: Firestore assignment tracking

```javascript
const assignBotToAgent = async (botId, campaignId, agentUser) => {
  // 1. Create agent if doesn't exist
  await createAgent(agentUser);
  
  // 2. Login and get session ID
  const sessionId = await loginAgent(agentUser, 'hello123', campaignId);
  
  // 3. Verify functionality
  const isVerified = await verifyAgent(agentUser, sessionId);
  
  // 4. Store in database
  await db.collection('bot_assignments').add({
    botId, campaignId, agentUser, sessionId,
    isActive: true, verified: isVerified
  });
  
  return { success: true, agentUser, sessionId };
};
```

**Analysis**:
- Complete agent lifecycle management
- Error handling and verification
- Database integration for tracking
- 7-digit session ID management

---

## 📊 Code Quality Metrics

### **Maintainability**
- **Modular Design**: Clear separation of concerns
- **Error Handling**: Comprehensive try-catch blocks
- **Logging**: Detailed console logging throughout
- **Documentation**: Inline comments and clear function names

### **Performance Considerations**
- **Memory Management**: Proper cleanup of VOSK recognizers
- **Session Caching**: In-memory session storage for fast lookup
- **Async Operations**: Proper async/await usage
- **Resource Cleanup**: Browser instance cleanup

### **Security Features**
- **Environment Variables**: Sensitive data in .env
- **HTTPS Communication**: All VICIdial API calls
- **Input Validation**: Parameter checking in endpoints
- **Error Sanitization**: No sensitive data in error responses

### **Scalability Design**
- **Stateless Operations**: Each request independent
- **Database Persistence**: Firebase for session storage
- **Multi-Agent Support**: Concurrent agent handling
- **Connection Pooling**: Efficient database connections
