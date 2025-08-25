# 🔌 API Endpoints Documentation

## Base URL
```
http://localhost:8080
```

## Authentication
- Most endpoints require valid VICIdial agent credentials
- Session IDs are managed automatically after agent login

---

## 🔐 Authentication Endpoints

### POST /web-login-agent
**Purpose**: Login agent via VICIdial web interface and store session ID

**Request Body**:
```json
{
  "agent_user": "8024"
}
```

**Response**:
```json
{
  "success": true,
  "agent_user": "8024",
  "sessionId": "1234567",
  "message": "Agent logged in via web interface, session ID stored for API calls"
}
```

**Process**:
1. Uses Playwright to automate VICIdial web login
2. Extracts real 7-digit session ID from VICIdial
3. Stores session ID for subsequent API calls
4. Handles multi-stage login (user → agent → campaign)

---

## 🤖 Bot Management Endpoints

### POST /start-bot-session
**Purpose**: Initialize a new bot conversation session

**Request Body**:
```json
{
  "agent_user": "8024",
  "botId": "customer_service_bot"
}
```

**Response**:
```json
{
  "sessionId": "1234567",
  "firestoreId": "abc123def456",
  "question": "Hello! How can I help you today?",
  "audioPath": "audio_1691234567890.mp3",
  "step": 0
}
```

**Process**:
1. Gets existing VICIdial session ID for agent
2. Transfers call to conference with agent
3. Connects agent to the call
4. Loads bot script from Firestore
5. Generates TTS audio for first question
6. Creates session tracking in Firebase

### POST /bot-session/:sessionId/respond
**Purpose**: Process user audio response and continue conversation

**Request Body**:
```json
{
  "audio": "base64_encoded_audio_buffer"
}
```

**Response**:
```json
{
  "classification": "yes",
  "message": "Transferring to live agent.",
  "done": true,
  "audioPath": null
}
```

**Classifications**:
- `"yes"` → Transfer to human agent
- `"no"` → End call  
- `"repeat"` → Repeat current question
- `"unrecognized"` → Continue to next script step

**Process**:
1. Find session by VICIdial session ID
2. Process audio through VOSK speech recognition
3. Classify response using keyword matching
4. Execute appropriate action (transfer/hangup/continue)
5. Generate TTS audio for next step (if continuing)

---

## 👤 Agent Management Endpoints

### POST /assign-bot-with-auto-login
**Purpose**: Assign bot to agent with automatic VICIdial login

**Request Body**:
```json
{
  "botId": "sales_bot",
  "campaignId": "001",
  "agentUser": "8025"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Bot assigned to agent with automatic login",
  "data": {
    "agentUser": "8025",
    "sessionId": "7654321",
    "botId": "sales_bot",
    "campaignId": "001",
    "verified": true,
    "sessionIdLength": 7
  }
}
```

**Process**:
1. Creates agent in VICIdial (if doesn't exist)
2. Logs in agent via API and gets session ID
3. Verifies agent functionality with test calls
4. Stores assignment in Firebase
5. Returns session details

### POST /refresh-agent-session
**Purpose**: Refresh VICIdial session for an existing agent

**Request Body**:
```json
{
  "agentUser": "8024"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Agent session refreshed successfully",
  "agentUser": "8024",
  "sessionId": "9876543"
}
```

### GET /available-agents
**Purpose**: Get list of currently logged-in agents

**Response**:
```json
{
  "success": true,
  "agents": [
    {
      "agentUser": "8024",
      "sessionId": "1234567",
      "status": "LOGGED_IN",
      "loginTime": "2025-08-11T16:00:00.000Z",
      "campaign": "001"
    }
  ],
  "count": 1
}
```

---

## 📊 Data Management Endpoints

### GET /active-bots
**Purpose**: Get all available bot configurations

**Response**:
```json
[
  {
    "id": "customer_service_bot",
    "bot_name": "Customer Service Bot",
    "script": [
      "Hello! How can I help you today?",
      "Would you like to speak with a live agent?"
    ],
    "voice": "en-US-Wavenet-F",
    "createdAt": "2025-08-11T15:30:00.000Z"
  }
]
```

### POST /bot
**Purpose**: Create or update a bot configuration

**Request Body**:
```json
{
  "botId": "support_bot",
  "script": [
    "Welcome to our support line.",
    "Are you calling about a technical issue?"
  ],
  "voice": "en-US-Wavenet-D"
}
```

**Response**:
```json
{
  "message": "Bot support_bot created."
}
```

### GET /campaigns
**Purpose**: Get available VICIdial campaigns

**Response**:
```json
[
  {
    "campaign_id": "001",
    "campaign_name": "Outbound Sales",
    "active": "Y"
  }
]
```

### GET /vcdial-agents
**Purpose**: Get VICIdial agent information

**Response**:
```json
[
  {
    "user": "8024",
    "full_name": "Agent 8024",
    "user_level": "1",
    "active": "Y"
  }
]
```

---

## 🔧 Debug & Utility Endpoints

### GET /hello
**Purpose**: Health check endpoint

**Response**:
```
👋 Hello world
```

### GET /debug/login-agent
**Purpose**: Test agent login functionality

**Query Parameters**:
- `agent_user` (optional) - Agent to login, defaults to env variable

**Response**:
```json
{
  "agent_user": "8024",
  "session_id": "1234567"
}
```

### GET /debug/webserver
**Purpose**: Test VICIdial API connectivity

**Response**:
```
VICIdial API response text...
```

---

## 📝 Bot Assignment (Legacy)

### POST /assign-bot-to-agent-and-campaign
**Purpose**: Legacy bot assignment method

**Request Body**:
```json
{
  "botId": "sales_bot",
  "campaignId": "001", 
  "agentId": "8024"
}
```

**Response**:
```json
{
  "success": true,
  "botResult": {
    "assignment_id": "12345",
    "status": "assigned"
  }
}
```

---

## 🔊 Audio Management

### Static Files: /audio/:filename
**Purpose**: Serve generated TTS audio files

**Example**:
```
GET /audio/audio_1691234567890.mp3
```

**Response**: MP3 audio file

---

## ⚠️ Error Responses

### Standard Error Format
```json
{
  "error": "Error message description"
}
```

### Common HTTP Status Codes
- `200` - Success
- `400` - Bad Request (missing parameters)
- `404` - Not Found (session/bot not found)
- `500` - Internal Server Error

### Example Error Scenarios

**Missing Parameters**:
```json
{
  "error": "agent_user and botId required"
}
```

**Session Not Found**:
```json
{
  "error": "No session found for agent 8024. Please login via web interface first."
}
```

**Bot Not Found**:
```json
{
  "error": "Bot not found"
}
```

---

## 🚀 Usage Flow Examples

### Complete Bot Setup Flow
```bash
# 1. Login agent via web interface
curl -X POST http://localhost:8080/web-login-agent \
  -H "Content-Type: application/json" \
  -d '{"agent_user": "8024"}'

# 2. Assign bot with auto-login
curl -X POST http://localhost:8080/assign-bot-with-auto-login \
  -H "Content-Type: application/json" \
  -d '{"botId": "sales_bot", "campaignId": "001", "agentUser": "8024"}'

# 3. Start bot session
curl -X POST http://localhost:8080/start-bot-session \
  -H "Content-Type: application/json" \
  -d '{"agent_user": "8024", "botId": "sales_bot"}'

# 4. Send user response
curl -X POST http://localhost:8080/bot-session/1234567/respond \
  -H "Content-Type: application/json" \
  -d '{"audio": "base64_audio_data"}'
```

### Agent Management Flow
```bash
# Check available agents
curl http://localhost:8080/available-agents

# Refresh agent session
curl -X POST http://localhost:8080/refresh-agent-session \
  -H "Content-Type: application/json" \
  -d '{"agentUser": "8024"}'

# Get active bots
curl http://localhost:8080/active-bots
```
