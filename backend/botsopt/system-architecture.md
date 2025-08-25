# 🏗️ System Architecture

## High-Level Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Web Client    │    │   VICIdial Web   │    │   VICIdial API  │
│   Frontend      │◄──►│   Interface      │◄──►│   (AGC/AMI)     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Express.js    │◄──►│   Playwright     │◄──►│   API Client    │
│   Server        │    │   Automation     │    │   Module        │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Bot Session   │◄──►│   VOSK Speech    │◄──►│   Google TTS    │
│   Manager       │    │   Recognition    │    │   Service       │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Firebase      │◄──►│   Session Store  │◄──►│   Audio Files   │
│   Database      │    │   (Memory Map)   │    │   Directory     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Component Details

### 1. **Express.js Server** (`index.js`)
- **Role**: Main application server and API gateway
- **Port**: 8080 (configurable via PORT env variable)
- **Key Features**:
  - CORS enabled for cross-origin requests
  - JSON body parser with 10MB limit
  - Static audio file serving from `/audio` directory
  - RESTful API endpoints for bot management

### 2. **VICIdial Integration Layer**

#### 2.1 **Web Automation** (`vicidialWebAutomation.js`)
- **Technology**: Playwright with Chromium
- **Purpose**: Automate VICIdial web interface interactions
- **Key Functions**:
  ```javascript
  class VicidialWebAutomation {
    async loginAgent(agentUser, agentPass)     // Multi-stage login process
    async setAgentStatus(status)               // Change agent status
    async makeCall(phoneNumber)                // Initiate outbound calls
    async hangupCall()                         // Terminate active calls
    async transferCall(transferNumber)         // Transfer calls
    async getCallStatus()                      // Get current call state
  }
  ```

#### 2.2 **API Client** (`vicidialApiClient.js`)
- **Protocol**: HTTP POST with form-encoded data
- **Authentication**: API user/pass credentials
- **Session Management**: In-memory Map storing agent sessions
- **Key API Functions**:
  - `log_agent` - Agent login via API
  - `external_dial` - Make outbound calls  
  - `external_hangup` - Hangup calls
  - `external_status` - Change agent status
  - `transfer_conference` - Conference call transfers
  - `recording` - Recording control

### 3. **Speech Processing Pipeline**

#### 3.1 **Speech Recognition** (`liveSTTHandler.js`)
- **Engine**: VOSK (Offline speech recognition)
- **Model**: `vosk-model-small-en-us-0.15`
- **Sample Rate**: 16kHz
- **Input**: Raw audio buffer from client
- **Output**: Transcribed text string
- **Process Flow**:
  ```javascript
  Audio Buffer → VOSK Recognizer → Transcription → Response Classification
  ```

#### 3.2 **Text-to-Speech** (`TTSService.js`)
- **Provider**: Google Cloud Text-to-Speech API  
- **Voice**: en-US-Wavenet-D (configurable)
- **Output Format**: MP3 audio files
- **Storage**: Local `/audio` directory with unique filenames
- **Authentication**: Service account JSON credentials

#### 3.3 **Response Classification** (`classifyResponse.js`)
- **Method**: Keyword matching with normalized text
- **Categories**:
  - `"yes"` - Positive responses (yes, yeah, sure, ok)
  - `"no"` - Negative responses (no, nope, never)  
  - `"repeat"` - Clarification requests (what, sorry, again)
  - `"unrecognized"` - Default for unmatched input

### 4. **Session Management System**

#### 4.1 **Firebase Integration** (`firebaseConfig.js`)
- **Database**: Cloud Firestore
- **Collections**:
  - `bots` - Bot configurations and scripts
  - `bot_sessions` - Active conversation sessions
  - `bot_assignments` - Agent-to-bot mappings

#### 4.2 **Session Data Structure**
```javascript
bot_sessions: {
  botId: string,                    // Reference to bot configuration
  agent_user: string,               // VICIdial agent identifier  
  vicidialSessionId: string,        // Real VICIdial 7-digit session ID
  firestoreSessionId: string,       // Firestore document ID
  currentStep: number,              // Current script step index
  responses: [{                     // User response history
    step: number,
    text: string, 
    classification: string
  }],
  done: boolean,                    // Session completion status
  createdAt: string                 // ISO timestamp
}
```

### 5. **Bot Logic Engine**

#### 5.1 **Script Execution Flow**
```javascript
1. Load bot script from Firestore
2. Generate TTS audio for current step  
3. Wait for user audio input
4. Process speech recognition
5. Classify user response
6. Determine next action:
   - "yes" → Transfer to human agent
   - "no" → Hangup call
   - "repeat" → Replay current step
   - "unrecognized" → Continue to next step
```

#### 5.2 **Action Handlers**
- **Transfer Flow**: `transferCall()` → Conference setup → Agent connection
- **Hangup Flow**: `hangupCall()` → Call termination → Status update
- **Continue Flow**: Next script step → TTS generation → Audio response

### 6. **Agent Management System** (`assignBotToCampaign.js`)

#### 6.1 **Automated Agent Creation**
```javascript
const assignBotToAgent = async (botId, campaignId, agentUser) => {
  1. Create agent in VICIdial system (if doesn't exist)
  2. Login agent and obtain 7-digit session ID  
  3. Verify agent functionality with test API calls
  4. Store assignment in Firestore database
  5. Return session details for immediate use
}
```

#### 6.2 **Session ID Generation**
- **Primary**: Extract from VICIdial API response (`SESSION_ID=12345`)
- **Secondary**: Extract from `conf_exten` parameter  
- **Fallback**: Generate 7-digit ID using timestamp + agent suffix
- **Validation**: Ensure exactly 7 digits for VICIdial compatibility

### 7. **Configuration Management**

#### 7.1 **Environment Variables** (`.env`)
```env
# VICIdial Configuration
VICIDIAL_API_URL=https://allegientlead.dialerhosting.com/agc
VICIDIAL_WEB_URL=https://allegientlead.dialerhosting.com  
VICIDIAL_API_USER=9999
VICIDIAL_API_PASS=kljKDOOytr789
VICIDIAL_CAMPAIGN=001

# Agent Credentials  
VICIDIAL_AGENT_USER=8024
VICIDIAL_AGENT_PASS=hello123
VICIDIAL_PHONE_LOGIN=8024

# Database Configuration
MYSQL_HOST=138.201.82.40
MYSQL_PORT=56645
MYSQL_USER=root
MYSQL_PASSWORD=r2qXhMxNCcnWXPtm
```

## Data Flow Architecture

### 1. **Bot Session Initialization**
```
Client Request → Agent Login → VICIdial Session → 
Bot Assignment → Script Loading → TTS Generation → 
Session Creation → Response with Audio
```

### 2. **Conversation Cycle**  
```
User Speech → Audio Upload → VOSK Processing → 
Text Extraction → Response Classification → 
Decision Logic → Action Execution → 
TTS Response → Audio Delivery
```

### 3. **Session Termination**
```
Final Action → Call Control (Transfer/Hangup) → 
Status Update → Session Cleanup → 
Database Update → Resource Cleanup
```

## Security Considerations

1. **API Authentication**: VICIdial API credentials stored in environment variables
2. **Session Management**: In-memory session storage with agent isolation  
3. **HTTPS Communication**: All VICIdial API calls use HTTPS with SSL agent
4. **Input Validation**: Request parameter validation for all endpoints
5. **Error Handling**: Comprehensive error logging and graceful degradation

## Scalability Features

1. **Stateless Design**: Each request can be handled independently
2. **Session Persistence**: Firebase ensures session data survives restarts
3. **Multi-Agent Support**: Concurrent handling of multiple agents (8001-8030)
4. **Resource Management**: Automatic cleanup of VOSK recognizers and audio files
5. **Connection Pooling**: Efficient database and API connection management
