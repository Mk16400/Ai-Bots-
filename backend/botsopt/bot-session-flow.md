# 🔄 Bot Session Flow Documentation

## Overview
This document details the complete flow of bot session initialization, conversation management, and termination in the VICIdial voicebot system.

---

## 🚀 Session Initialization Flow

### Step 1: Agent Web Login
**Endpoint**: `POST /web-login-agent`

```mermaid
graph TD
    A[Client Request] --> B[Playwright Browser Launch]
    B --> C[Navigate to VICIdial Web Interface]
    C --> D[Fill User Credentials]
    D --> E[Submit Login Form]
    E --> F[Fill Agent Credentials]
    F --> G[Select Campaign]
    G --> H[Extract Session ID]
    H --> I[Store Session in Memory Map]
    I --> J[Return Session ID to Client]
```

**Code Flow** (`vicidialWebAutomation.js`):
```javascript
async loginAgent(agentUser, agentPass) {
  // Stage 1: User login (API credentials)
  await this.page.fill('input[name="phone_login"]', agentUser);
  await this.page.fill('input[name="phone_pass"]', agentPass);
  await this.page.click('input[type="submit"]');

  // Stage 2: Agent login 
  await this.page.fill('input[name="phone_login"]', agentUser);
  await this.page.fill('input[name="phone_pass"]', agentPass);
  await this.page.click('input[type="submit"]');

  // Stage 3: Campaign selection
  await this.page.selectOption('select[name="campaign"]', '001');
  await this.page.click('input[type="submit"]');

  // Extract 7-digit session ID
  const sessionId = await this.extractSessionId();
  return sessionId;
}
```

### Step 2: Bot Assignment (Optional)
**Endpoint**: `POST /assign-bot-with-auto-login`

```mermaid
graph TD
    A[Assignment Request] --> B[Create Agent in VICIdial]
    B --> C[Login Agent via API]
    C --> D[Generate/Extract Session ID]
    D --> E[Verify Agent Functionality]
    E --> F[Store Assignment in Firebase]
    F --> G[Return Assignment Details]
```

**Process**:
1. **Agent Creation**: Creates agent in VICIdial system if doesn't exist
2. **API Login**: Uses `log_agent` function to get session
3. **Session ID Management**: Ensures 7-digit session ID format
4. **Verification**: Tests agent with recording status and external status calls
5. **Database Storage**: Stores assignment in Firestore for tracking

### Step 3: Bot Session Start
**Endpoint**: `POST /start-bot-session`

```mermaid
graph TD
    A[Session Start Request] --> B[Get Stored VICIdial Session]
    B --> C[Transfer Call to Conference]
    C --> D[Connect Agent to Call]
    D --> E[Start Recording]
    E --> F[Load Bot Script from Firebase]
    F --> G[Generate TTS for First Question]
    G --> H[Create Session Document]
    H --> I[Return Session Details + Audio]
```

**Detailed Code Flow** (`index.js` lines 108-174):
```javascript
app.post("/start-bot-session", async (req, res) => {
  const { agent_user, botId } = req.body;

  // 1. Get existing session ID
  const vicidialSessionId = getSessionId(agent_user);
  
  // 2. VICIdial call setup
  await transferCall(agent_user);      // Conference setup
  await callAgent(agent_user);         // Connect agent
  await getRecordingStatus(agent_user); // Start recording
  
  // 3. Load bot configuration
  const botDoc = await db.collection("bots").doc(botId).get();
  const script = botDoc.data().script;
  const voice = botDoc.data().voice;
  
  // 4. Generate first audio response
  const audioPath = await speakText(script[0], voice);
  
  // 5. Create session tracking
  const sessionRef = await db.collection("bot_sessions").add({
    botId, agent_user, vicidialSessionId,
    currentStep: 0, responses: [], done: false
  });
  
  return res.json({
    sessionId: vicidialSessionId,  // VICIdial session ID
    question: script[0],
    audioPath: path.basename(audioPath),
    step: 0
  });
});
```

---

## 💬 Conversation Management Flow

### User Response Processing
**Endpoint**: `POST /bot-session/:sessionId/respond`

```mermaid
graph TD
    A[Audio Upload] --> B[Find Session by VICIdial ID]
    B --> C[VOSK Speech Recognition]
    C --> D[Text Extraction]
    D --> E[Response Classification]
    E --> F{Classification Type}
    F -->|"yes"| G[Transfer to Human Agent]
    F -->|"no"| H[Hangup Call]
    F -->|"repeat"| I[Replay Current Step]
    F -->|"unrecognized"| J[Continue to Next Step]
    G --> K[End Session]
    H --> K
    I --> L[Return Same Audio]
    J --> M[Generate Next TTS]
    M --> N[Update Session State]
    L --> N
    N --> O[Return Response]
```

### Speech Recognition Process
**File**: `liveSTTHandler.js`

```javascript
function recognizeLiveAudio(audioBuffer, callback) {
  // 1. Initialize VOSK recognizer
  const recognizer = new vosk.Recognizer({ 
    model: model, 
    sampleRate: 16000 
  });
  
  // 2. Convert buffer to readable stream
  const audioStream = Readable.from(audioBuffer);
  
  // 3. Process audio chunks
  audioStream.on("data", (chunk) => {
    recognizer.acceptWaveform(chunk);
  });
  
  // 4. Extract final result
  audioStream.on("end", () => {
    const finalResult = recognizer.finalResult();
    callback(null, finalResult.text);
    recognizer.free(); // Memory cleanup
  });
}
```

### Response Classification Logic
**File**: `classifyResponse.js`

```javascript
function classifyResponse(text) {
  const normalized = text.toLowerCase();
  
  // Define keyword sets
  const yesKeywords = ["yes", "yeah", "yep", "sure", "ok"];
  const noKeywords = ["no", "nope", "never", "not really"];
  const repeatKeywords = ["repeat", "again", "what", "sorry"];
  
  // Classification logic
  if (yesKeywords.some(k => normalized.includes(k))) return "yes";
  if (noKeywords.some(k => normalized.includes(k))) return "no";
  if (repeatKeywords.some(k => normalized.includes(k))) return "repeat";
  
  return "unrecognized";
}
```

### Action Execution

#### Transfer to Human Agent
```javascript
if (classification === "yes") {
  await transferCall(session.agent_user);  // VICIdial API call
  done = true;
  message = "Transferring to live agent.";
}
```

#### End Call
```javascript
else if (classification === "no") {
  await setStatus(session.agent_user, "A");  // Set status to Available
  await hangupCall(session.agent_user);      // Hangup via VICIdial API
  done = true;
  message = "Ending call.";
}
```

#### Continue Conversation
```javascript
else {
  const nextStep = session.currentStep + 1;
  if (nextStep >= script.length) {
    done = true;
    message = "Script complete.";
  } else {
    message = script[nextStep];
    audio = await speakText(message, voice);  // Generate TTS
    await sessionRef.update({ 
      currentStep: nextStep, 
      responses, 
      done 
    });
  }
}
```

---

## 🔊 Audio Processing Pipeline

### Text-to-Speech Generation
**File**: `TTSService.js`

```javascript
async function speakText(text, voiceName = "en-US-Wavenet-D") {
  // 1. Prepare Google Cloud TTS request
  const request = {
    input: { text },
    voice: { languageCode: "en-US", name: voiceName },
    audioConfig: { audioEncoding: "MP3" }
  };
  
  // 2. Generate speech audio
  const [response] = await client.synthesizeSpeech(request);
  
  // 3. Save to file with unique name
  const fileName = `audio_${Date.now()}_${Math.floor(Math.random() * 10000)}.mp3`;
  const filePath = path.join(audioDir, fileName);
  await fs.writeFile(filePath, response.audioContent, "binary");
  
  return filePath;
}
```

### Audio File Management
- **Directory**: `/audio` (served as static files)
- **Format**: MP3 files with unique timestamps
- **Naming**: `audio_[timestamp]_[random].mp3`
- **Cleanup**: Files persist for client access

---

## 📊 Session State Management

### Firebase Session Document Structure
```javascript
{
  // Identification
  botId: "customer_service_bot",
  agent_user: "8024",
  vicidialSessionId: "1234567",        // Real VICIdial session
  firestoreSessionId: "abc123def456",  // Firestore document ID
  
  // Conversation State
  currentStep: 2,                      // Current script position
  responses: [                         // User response history
    {
      step: 0,
      text: "hello there",
      classification: "unrecognized"
    },
    {
      step: 1,
      text: "yes please",
      classification: "yes"
    }
  ],
  
  // Session Status
  done: false,                         // Conversation completion
  createdAt: "2025-08-11T16:00:00.000Z"
}
```

### Session Lookup Process
```javascript
// Find session by VICIdial session ID (not Firestore ID)
const sessionQuery = await db.collection("bot_sessions")
  .where("vicidialSessionId", "==", sessionId)
  .limit(1)
  .get();

if (sessionQuery.empty) {
  return res.status(404).json({ error: "Session not found" });
}

const sessionDoc = sessionQuery.docs[0];
const session = sessionDoc.data();
```

---

## ⚡ VICIdial API Integration

### Key API Functions Used

#### 1. Transfer Call
```javascript
await callVicidialAPI({
  function: "transfer_conference",
  agent_user,
  session_user: agent_user,
  session_id,
  value: "DIAL_WITH_CUSTOMER",
  phone_number: "8600051"
});
```

#### 2. External Dial
```javascript
await callVicidialAPI({
  function: "external_dial",
  agent_user,
  session_id,
  phone_code: "1",
  number_to_dial: "8600051",
  campaign: CAMPAIGN
});
```

#### 3. Hangup Call
```javascript
await callVicidialAPI({
  function: "external_hangup",
  agent_user,
  session_id,
  value: "1"
});
```

#### 4. Set Agent Status
```javascript
await callVicidialAPI({
  function: "external_status",
  agent_user,
  session_id,
  value: "A"  // Available
});
```

---

## 🔄 Complete Session Lifecycle

### 1. **Preparation Phase**
- Agent login via web automation
- Session ID extraction and storage
- Bot assignment to campaign

### 2. **Initialization Phase**  
- VICIdial call setup (transfer, dial, record)
- Bot script loading from Firestore
- First TTS audio generation
- Session document creation

### 3. **Conversation Phase**
- Audio upload from client
- Speech recognition processing
- Response classification
- Action decision and execution
- TTS generation for continuation

### 4. **Termination Phase**
- Final action execution (transfer/hangup)
- VICIdial status updates
- Session state finalization
- Resource cleanup

### 5. **Cleanup Phase**
- Memory cleanup (VOSK recognizers)
- Session document updates
- Audio file retention for serving

---

## 🚨 Error Handling & Recovery

### Common Error Scenarios

1. **Session Not Found**
   - No VICIdial session for agent
   - Solution: Re-login via `/web-login-agent`

2. **Bot Configuration Missing**
   - Bot document not found in Firestore
   - Solution: Create bot via `/bot` endpoint

3. **Speech Recognition Failure**
   - VOSK model issues or audio format problems
   - Solution: Graceful degradation to "unrecognized"

4. **VICIdial API Errors**
   - Network issues or authentication failure
   - Solution: Retry logic and error logging

5. **TTS Generation Failure**
   - Google Cloud API issues
   - Solution: Return text response without audio

### Recovery Mechanisms

- **Session Persistence**: Firebase ensures session survival across restarts
- **Automatic Retry**: VICIdial API calls have built-in retry logic
- **Graceful Degradation**: System continues operation with reduced functionality
- **Error Logging**: Comprehensive logging for debugging and monitoring
