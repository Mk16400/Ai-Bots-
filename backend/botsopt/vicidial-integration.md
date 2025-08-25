# 🔗 VICIdial Integration Guide

## Overview
This document details the technical integration between the voicebot backend and VICIdial dialer system, including API usage, web automation, and call control mechanisms.

---

## 🏗️ VICIdial System Architecture

### **VICIdial Components**
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Web Interface │    │   AGC API        │    │   MySQL         │
│   (vicidial.php)│◄──►│   (api.php)      │◄──►│   Database      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Asterisk PBX  │◄──►│   AMI Interface  │◄──►│   Call Routing  │
│   (SIP/IAX)     │    │   (Port 5038)    │    │   Logic         │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

### **Integration Points**
1. **Web Interface**: Playwright automation for agent login
2. **AGC API**: HTTP-based call control and agent management  
3. **AMI**: Real-time call events and monitoring
4. **Database**: Direct MySQL queries for advanced operations

---

## 🌐 Web Interface Integration

### **Login Automation Process**

#### **Stage 1: Initial Authentication**
```javascript
// Navigate to VICIdial login page
const loginUrl = `${process.env.VICIDIAL_WEB_URL}/agc/vicidial.php`;
await this.page.goto(loginUrl, { waitUntil: 'networkidle' });

// Fill user credentials (API user)
await this.page.fill('input[name="phone_login"]', agentUser);
await this.page.fill('input[name="phone_pass"]', agentPass);
await this.page.click('input[type="submit"]');
```

#### **Stage 2: Agent Authentication**
```javascript
// Wait for page load and fill agent credentials
await this.page.waitForLoadState('networkidle');

// Check if additional agent login is required
const agentLoginField = await this.page.$('input[name="phone_login"]');
if (agentLoginField) {
  await this.page.fill('input[name="phone_login"]', agentUser);
  await this.page.fill('input[name="phone_pass"]', agentPass);
  await this.page.click('input[type="submit"]');
}
```

#### **Stage 3: Campaign Selection**
```javascript
// Select campaign from dropdown
const campaignSelector = 'select[name="campaign"]';
await this.page.waitForSelector(campaignSelector);

// Load available campaigns
await this.page.evaluate(() => {
  if (typeof login_allowable_campaigns === 'function') {
    login_allowable_campaigns();
  }
});

// Select campaign 001
await this.page.selectOption(campaignSelector, '001');
await this.page.click('input[type="submit"]');
```

### **Session ID Extraction Methods**

#### **Method 1: URL Parameters**
```javascript
const sessionMatch = currentUrl.match(/session_id=([^&]+)/);
if (sessionMatch) {
  return sessionMatch[1];
}
```

#### **Method 2: JavaScript Variables**
```javascript
const sessionData = await this.page.evaluate(() => {
  // VICIdial stores session ID in global variables
  if (typeof conf_exten !== 'undefined' && conf_exten !== '0') {
    return conf_exten; // Primary session identifier
  }
  if (typeof session_id !== 'undefined') {
    return session_id;
  }
  return null;
});
```

#### **Method 3: HTML Form Fields**
```javascript
const sessionInputs = await this.page.$$eval(
  'input[name*="session"], input[name*="conf"]', 
  inputs => inputs.map(input => input.value)
);
```

#### **Method 4: Regex Pattern Matching**
```javascript
const patterns = [
  /session_id[=:]\s*([0-9]{4,})/i,
  /conf_exten[=:]\s*([0-9]{4,})/i,
  /var session_id\s*=\s*['"]([0-9]{4,})['\"]/i
];

for (const pattern of patterns) {
  const match = pageContent.match(pattern);
  if (match && match[1] !== '0') {
    return match[1];
  }
}
```

---

## 🔧 AGC API Integration

### **API Base Configuration**
```javascript
const BASE_URL = "https://allegientlead.dialerhosting.com/agc/api.php";
const API_CREDENTIALS = {
  user: "9999",              // API user ID
  pass: "kljKDOOytr789",     // API password
  source: "botapi",          // Source identifier
  has_ssl: "1",              // HTTPS enabled
  protocol_version: "2"      // API version
};
```

### **Core API Functions**

#### **Agent Login** (`log_agent`)
```javascript
const loginResponse = await callVicidialAPI({
  function: 'log_agent',
  agent_user: '8024',
  agent_pass: 'hello123',
  phone_login: '8024',
  phone_pass: 'hello123',
  campaign: '001',
  format: 'text'
});

// Response format:
// "SUCCESS: Agent logged in - SESSION_ID=1234567"
const sessionMatch = loginResponse.match(/SESSION_ID=(\d+)/i);
```

#### **External Dial** (`external_dial`)
```javascript
await callVicidialAPI({
  function: 'external_dial',
  agent_user: '8024',
  session_user: '8024',
  session_id: '1234567',
  phone_code: '1',
  number_to_dial: '8600051',    // Bot extension
  campaign: '001',
  search: 'NO',
  preview: 'NO',
  focus: 'YES',
  format: 'text'
});
```

#### **Transfer Conference** (`transfer_conference`)
```javascript
await callVicidialAPI({
  function: 'transfer_conference',
  agent_user: '8024',
  session_user: '8024',
  session_id: '1234567',
  value: 'DIAL_WITH_CUSTOMER',
  phone_number: '8600051',
  format: 'text'
});
```

#### **External Status** (`external_status`)
```javascript
await callVicidialAPI({
  function: 'external_status',
  agent_user: '8024',
  session_user: '8024',
  session_id: '1234567',
  value: 'READY',              // Agent status
  format: 'text'
});
```

#### **Call Hangup** (`external_hangup`)
```javascript
await callVicidialAPI({
  function: 'external_hangup',
  agent_user: '8024',
  session_user: '8024',
  session_id: '1234567',
  value: '1',
  format: 'text'
});
```

#### **Recording Control** (`recording`)
```javascript
await callVicidialAPI({
  function: 'recording',
  agent_user: '8024',
  session_user: '8024',
  session_id: '1234567',
  value: 'STATUS',             // START, STOP, STATUS
  format: 'text'
});
```

### **API Response Handling**
```javascript
async function callVicidialAPI(params) {
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: qs.stringify({ ...API_CREDENTIALS, ...params }),
    agent: new https.Agent({ rejectUnauthorized: false })
  });
  
  const text = await response.text();
  
  // Log all API interactions
  console.log(`AGC REQUEST → ${params.function}`);
  console.log(`AGC RESPONSE → ${text.trim()}`);
  
  return text;
}
```

---

## 📞 AMI (Asterisk Manager Interface)

### **AMI Connection Setup**
```javascript
const AmiClient = require("asterisk-ami-client");

const ami = new AmiClient({
  reconnect: true,
  keepAlive: true,
});

await ami.connect("admin", "1234", {
  host: "138.201.82.40",
  port: 5038,
});
```

### **Call Event Monitoring**
```javascript
// Listen for call events
ami.on('event', (event) => {
  switch(event.event) {
    case 'Newchannel':
      console.log('New call channel created:', event.channel);
      break;
    case 'Hangup':
      console.log('Call ended:', event.channel);
      break;
    case 'Bridge':
      console.log('Call bridged:', event.channel1, event.channel2);
      break;
  }
});

// Send AMI actions
await ami.send({
  action: 'Originate',
  channel: 'SIP/8024',
  context: 'default',
  exten: '8600051',
  priority: 1
});
```

---

## 🎯 Call Flow Integration

### **Bot Session Call Setup**
```mermaid
sequenceDiagram
    participant C as Client
    participant B as Bot Backend
    participant V as VICIdial
    participant A as Asterisk
    
    C->>B: POST /start-bot-session
    B->>V: transfer_conference (setup conference)
    V->>A: Create conference bridge
    B->>V: external_dial (dial bot extension)
    V->>A: Originate call to 8600051
    B->>V: recording (start recording)
    V->>A: Start call recording
    B->>C: Return session details + audio
```

### **Conference Bridge Architecture**
```
Customer Call ──┐
                ├── Conference Bridge ──► Recording
Agent (8024) ───┤
                │
Bot (8600051) ──┘
```

### **Call Control States**
```javascript
const CallStates = {
  IDLE: 'Agent not in call',
  RINGING: 'Call being initiated', 
  INCALL: 'Active call in progress',
  PAUSED: 'Agent on pause',
  WRAPUP: 'Post-call processing',
  READY: 'Ready for next call'
};
```

---

## 🔄 Agent Management System

### **Automated Agent Creation**
```javascript
async function createAgent(agentUser, agentPass = 'hello123') {
  const createResponse = await callVicidialAPI({
    function: 'add_user',
    user: agentUser,
    pass: agentPass,
    level: '1',                    // Agent level
    full_name: `Agent ${agentUser}`,
    phone_login: agentUser,
    phone_pass: agentPass,
    hotkeys_active: '1',
    voicemail_id: agentUser,
    email: `${agentUser}@company.com`,
    format: 'text'
  });
  
  return createResponse.includes('SUCCESS');
}
```

### **Agent Verification Process**
```javascript
async function verifyAgent(agentUser, sessionId) {
  try {
    // Test 1: Check recording functionality
    const statusCheck = await callVicidialAPI({
      function: 'recording',
      agent_user: agentUser,
      session_id: sessionId,
      value: 'STATUS'
    });
    
    // Test 2: Set agent status
    const statusResult = await callVicidialAPI({
      function: 'external_status',
      agent_user: agentUser,
      session_id: sessionId,
      value: 'READY'
    });
    
    return statusCheck.includes('NOTICE') || statusResult.includes('SUCCESS');
  } catch (error) {
    return false;
  }
}
```

### **Session ID Management**
```javascript
// Generate 7-digit session ID if extraction fails
function generateSessionId(agentUser) {
  const timestamp = Date.now().toString();
  const agentSuffix = agentUser.slice(-2);
  const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  const sessionId = `${agentSuffix}${timestamp.slice(-4)}${randomNum}`.slice(-7);
  
  // Ensure exactly 7 digits
  return sessionId.padStart(7, '0').slice(-7);
}
```

---

## 🗄️ Database Integration

### **VICIdial Database Schema**
```sql
-- Key tables used by the system
vicidial_users          -- Agent and user management
vicidial_campaigns      -- Campaign configurations  
vicidial_sessions       -- Active agent sessions
vicidial_log            -- Call logs and records
vicidial_agent_log      -- Agent activity tracking
```

### **Agent Status Query**
```sql
SELECT user, status, campaign_id, conf_exten 
FROM vicidial_live_agents 
WHERE user = '8024' 
AND status IN ('READY', 'INCALL', 'PAUSED');
```

### **Session Validation Query**
```sql
SELECT conf_exten, server_ip, campaign_id
FROM vicidial_sessions
WHERE user = '8024'
AND closer_campaigns LIKE '%001%';
```

---

## 🔒 Security & Authentication

### **Multi-Layer Authentication**
1. **API Level**: VICIdial API user/pass (9999/kljKDOOytr789)
2. **Agent Level**: Agent credentials (8024/hello123)  
3. **Session Level**: Dynamic 7-digit session IDs
4. **Campaign Level**: Campaign-specific permissions

### **SSL Configuration**
```javascript
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,  // Required for self-signed certificates
  keepAlive: true,
  timeout: 30000
});
```

### **Session Security**
- Session IDs are unique and time-limited
- In-memory storage prevents session hijacking
- Regular session validation and cleanup
- Automatic session refresh on expiration

---

## 📊 Error Handling & Recovery

### **Common VICIdial Errors**

#### **Authentication Failures**
```
ERROR: Invalid username/password
ERROR: User not active
ERROR: Campaign not found
```

#### **Session Errors**
```
ERROR: Invalid session ID
ERROR: Session expired
ERROR: Agent not logged in
```

#### **Call Control Errors**
```
ERROR: Agent not available
ERROR: Extension busy
ERROR: Conference not found
```

### **Recovery Strategies**

#### **Session Recovery**
```javascript
async function recoverSession(agentUser) {
  try {
    // Try to get existing session
    let sessionId = sessionMap.get(agentUser);
    
    if (!sessionId) {
      // Re-login via web automation
      const automation = new VicidialWebAutomation();
      await automation.initialize();
      sessionId = await automation.loginAgent(agentUser, 'hello123');
      await automation.close();
      
      // Store new session
      setWebSessionId(agentUser, sessionId);
    }
    
    return sessionId;
  } catch (error) {
    throw new Error(`Session recovery failed: ${error.message}`);
  }
}
```

#### **Connection Recovery**
```javascript
async function retryApiCall(apiFunction, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await apiFunction();
    } catch (error) {
      if (attempt === maxRetries) throw error;
      
      console.log(`Attempt ${attempt} failed, retrying...`);
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
}
```

---

## 📈 Performance Optimization

### **Connection Pooling**
```javascript
const https = require('https');

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 10,
  maxFreeSockets: 5,
  timeout: 30000
});
```

### **Session Caching**
```javascript
const sessionCache = new Map();

// Cache with TTL
function cacheSession(agentUser, sessionId, ttl = 3600000) {
  sessionCache.set(agentUser, {
    sessionId,
    timestamp: Date.now(),
    ttl
  });
}

function getSessionFromCache(agentUser) {
  const cached = sessionCache.get(agentUser);
  if (!cached) return null;
  
  if (Date.now() - cached.timestamp > cached.ttl) {
    sessionCache.delete(agentUser);
    return null;
  }
  
  return cached.sessionId;
}
```

### **Concurrent Agent Handling**
```javascript
const agentPool = new Map();

async function processAgentsConcurrently(agents, maxConcurrency = 5) {
  const results = [];
  
  for (let i = 0; i < agents.length; i += maxConcurrency) {
    const batch = agents.slice(i, i + maxConcurrency);
    const batchPromises = batch.map(agent => processAgent(agent));
    const batchResults = await Promise.allSettled(batchPromises);
    results.push(...batchResults);
  }
  
  return results;
}
```
