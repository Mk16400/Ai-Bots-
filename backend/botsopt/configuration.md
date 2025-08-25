# ⚙️ Configuration & Deployment Guide

## Environment Variables Configuration

### 📋 Complete Environment Variables

```env
# Feature Flags
USE_MOCK_STT=false                # Enable/disable mock speech-to-text
USE_MOCK_FIREBASE=false           # Enable/disable mock Firebase
USE_MOCK_TTS=false                # Enable/disable mock text-to-speech

# Server Configuration
PORT=8080                         # Express.js server port

# MySQL Database Configuration (VICIdial)
MYSQL_HOST=138.201.82.40          # VICIdial MySQL host
MYSQL_PORT=56645                  # MySQL port
MYSQL_USER=root                   # Database username
MYSQL_PASSWORD=r2qXhMxNCcnWXPtm   # Database password
MYSQL_DB=asterisk                 # VICIdial database name

# VICIdial API Configuration
VICIDIAL_BASE_URL=https://allegientlead.dialerhosting.com     # Base VICIdial URL
VICIDIAL_WEB_URL=https://allegientlead.dialerhosting.com      # Web interface URL
VICIDIAL_API_URL=https://allegientlead.dialerhosting.com/agc  # API endpoint
VALIDATE_FIREWALL_URL=https://allegientlead.dialerhosting.com:81/validatefirewall.php

# VICIdial API Credentials
VICIDIAL_API_USER=9999            # API user ID
VICIDIAL_API_PASS=kljKDOOytr789   # API password
VICIDIAL_SOURCE=botapi            # API source identifier

# Agent Configuration
VICIDIAL_AGENT_USER=8024          # Default agent user ID
VICIDIAL_AGENT_PASS=hello123      # Agent password
VICIDIAL_PHONE_LOGIN=8024         # Phone login ID
VICIDIAL_PHONE_PASS=hello123      # Phone password

# Campaign Configuration
VICIDIAL_CAMPAIGN=001             # Default campaign ID

# Google Cloud Configuration (for TTS)
GOOGLE_SERVICE_ACCOUNT_JSON='{...}'  # Service account JSON (optional)
```

---

## 📦 Dependencies Analysis

### **Production Dependencies** (`package.json`)

```json
{
  "dependencies": {
    "@google-cloud/text-to-speech": "^6.1.0",    // Google Cloud TTS
    "asterisk-ami-client": "^1.1.5",             // Asterisk AMI connection
    "asterisk-manager": "^0.2.0",                // Alternative AMI client
    "bcryptjs": "^2.4.3",                        // Password hashing
    "cors": "^2.8.5",                            // Cross-origin resource sharing
    "dotenv": "^16.3.1",                         // Environment variable loading
    "express": "^4.18.2",                        // Web framework
    "firebase-admin": "^11.11.0",                // Firebase Admin SDK
    "mysql": "^2.18.1",                          // MySQL client (legacy)
    "mysql2": "^3.14.1",                         // MySQL client (modern)
    "node-fetch": "^2.7.0",                      // HTTP client
    "playwright": "^1.53.2",                     // Browser automation
    "vosk": "^0.3.39",                           // Speech recognition
    "ws": "^8.18.3",                             // WebSocket client
    "ffi-napi": "^4.0.3"                         // Foreign Function Interface
  }
}
```

### **Key Dependency Purposes**

- **Playwright**: Web automation for VICIdial login
- **VOSK**: Offline speech recognition engine
- **Firebase Admin**: Database and authentication
- **Google Cloud TTS**: Text-to-speech synthesis
- **Express.js**: RESTful API server
- **MySQL2**: VICIdial database connectivity

---

## 🏗️ Installation & Setup

### **1. System Requirements**

- **Node.js**: Version 16+ (recommended 18+)
- **Operating System**: Windows/Linux/macOS
- **Memory**: Minimum 2GB RAM (4GB recommended)
- **Storage**: 500MB for dependencies + VOSK models
- **Network**: HTTPS access to VICIdial server

### **2. Installation Steps**

```bash
# 1. Clone repository
git clone <repository-url>
cd allegiant_IT_solutions_voicebot_backend

# 2. Install Node.js dependencies
npm install

# 3. Install Playwright browsers
npx playwright install --with-deps

# 4. Download VOSK model
mkdir -p model
wget https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
unzip vosk-model-small-en-us-0.15.zip -d model/
```

### **3. Environment Setup**

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Configure environment variables
nano .env

# 3. Set up Google Cloud credentials (if using TTS)
# Option A: Service account JSON in environment variable
export GOOGLE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'

# Option B: Service account key file
cp path/to/serviceAccountKey.json ./
```

### **4. Firebase Setup**

```bash
# 1. Install Firebase CLI
npm install -g firebase-tools

# 2. Login to Firebase
firebase login

# 3. Initialize Firebase project
firebase init firestore

# 4. Create Firestore collections:
#    - bots (bot configurations)
#    - bot_sessions (active sessions)
#    - bot_assignments (agent assignments)
```

---

## 🔧 VOSK Model Configuration

### **Model Requirements**
- **Language**: English (en-us)
- **Size**: Small model (~50MB) for faster processing
- **Location**: `./model/vosk-model-small-en-us-0.15/`

### **Alternative Models**
```bash
# Large model (better accuracy, slower)
wget https://alphacephei.com/vosk/models/vosk-model-en-us-0.22.zip

# Lightweight model (faster, lower accuracy)
wget https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
```

### **Model Directory Structure**
```
model/
└── vosk-model-small-en-us-0.15/
    ├── am/
    ├── graph/
    ├── ivector/
    ├── conf/
    └── README
```

---

## 🌐 VICIdial Configuration

### **Required VICIdial Setup**

1. **API User Configuration**
   ```sql
   INSERT INTO vicidial_users (
     user, pass, user_level, active, 
     modify_campaigns, agentcall_manual
   ) VALUES (
     '9999', 'kljKDOOytr789', '9', 'Y', 
     '1', '1'
   );
   ```

2. **Agent User Setup**
   ```sql
   INSERT INTO vicidial_users (
     user, pass, user_level, active,
     phone_login, phone_pass
   ) VALUES (
     '8024', 'hello123', '1', 'Y',
     '8024', 'hello123'
   );
   ```

3. **Campaign Configuration**
   - Campaign ID: `001`
   - Auto-dial settings enabled
   - Agent API access permitted

### **VICIdial Server Requirements**
- **API Access**: AGC (Asterisk Gateway Card) enabled
- **HTTPS**: SSL certificate configured
- **Firewall**: API port accessible
- **Extensions**: Bot extension `8600051` configured

---

## 🔒 Security Configuration

### **SSL/TLS Settings**
```javascript
// Custom HTTPS agent for VICIdial API
const AGENT = new https.Agent({ 
  rejectUnauthorized: false  // Required for self-signed certificates
});
```

### **Authentication Flow**
1. **API Authentication**: User/pass for VICIdial API
2. **Agent Authentication**: Agent credentials for login
3. **Session Management**: Secure session ID storage
4. **Firebase Auth**: Service account authentication

### **Security Best Practices**
- Store sensitive data in environment variables
- Use HTTPS for all external communications
- Implement request rate limiting
- Log authentication attempts
- Regularly rotate API credentials

---

## 🚀 Deployment Options

### **Option 1: Local Development**
```bash
# Install dependencies
npm install

# Start development server
npm start

# Or with nodemon for auto-restart
npm install -g nodemon
nodemon index.js
```

### **Option 2: Docker Deployment**
```dockerfile
FROM node:18-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Install Playwright dependencies
RUN npx playwright install --with-deps

COPY . .
EXPOSE 8080

CMD ["npm", "start"]
```

### **Option 3: PM2 Process Manager**
```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start index.js --name "voicebot-backend"

# Save PM2 configuration
pm2 save
pm2 startup
```

### **Option 4: Cloud Platform Deployment**

#### **Google Cloud Run**
```yaml
service: voicebot-backend
runtime: nodejs18

env_variables:
  PORT: 8080
  VICIDIAL_API_URL: https://allegientlead.dialerhosting.com/agc
  # ... other environment variables

automatic_scaling:
  min_instances: 1
  max_instances: 10
```

#### **AWS Elastic Beanstalk**
```json
{
  "AWSEBDockerrunVersion": 2,
  "containerDefinitions": [
    {
      "name": "voicebot-backend",
      "image": "voicebot:latest",
      "essential": true,
      "memory": 512,
      "portMappings": [
        {
          "hostPort": 8080,
          "containerPort": 8080
        }
      ]
    }
  ]
}
```

---

## 🔍 Monitoring & Logging

### **Application Logging**
```javascript
// Enhanced logging configuration
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
    new winston.transports.Console()
  ]
});
```

### **Health Check Endpoints**
```javascript
// Health check implementation
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});
```

### **Monitoring Metrics**
- **Response Times**: API endpoint performance
- **Error Rates**: Failed requests and exceptions
- **Memory Usage**: Node.js heap memory
- **VICIdial Connectivity**: API response times
- **Speech Recognition**: VOSK processing times
- **Session Counts**: Active bot sessions

---

## 🧪 Testing Configuration

### **Test Environment Setup**
```bash
# Install test dependencies
npm install --save-dev jest supertest

# Run tests
npm test

# Run with coverage
npm run test:coverage
```

### **Mock Configurations**
```env
# Enable mocking for testing
USE_MOCK_STT=true
USE_MOCK_FIREBASE=true
USE_MOCK_TTS=true
```

### **Test Database Setup**
```javascript
// Firebase emulator for testing
const admin = require('firebase-admin');

if (process.env.NODE_ENV === 'test') {
  admin.initializeApp({
    projectId: 'test-project',
    databaseURL: 'http://localhost:8080'
  });
}
```

---

## 🔄 Backup & Recovery

### **Database Backup**
```bash
# Firestore backup
gcloud firestore export gs://backup-bucket/$(date +%Y%m%d-%H%M%S)

# MySQL backup (VICIdial)
mysqldump -h $MYSQL_HOST -P $MYSQL_PORT -u $MYSQL_USER -p $MYSQL_DB > backup.sql
```

### **Configuration Backup**
- Environment variables
- Firebase service account keys
- VOSK models
- Audio files directory
- SSL certificates

### **Recovery Procedures**
1. **Environment Restoration**: Restore .env file
2. **Dependencies**: `npm install`
3. **Models**: Re-download VOSK models
4. **Database**: Restore Firestore collections
5. **Testing**: Verify API connectivity
