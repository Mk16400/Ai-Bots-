# 🔧 Dialer Level Agent Status Solution

## 🚨 **Problem Identified**

When you increase the dialer level in Vicidial, agents assigned to bots remain in **PAUSE** state instead of automatically transitioning to **READY** state, preventing them from receiving calls.

## 🔍 **Root Cause Analysis**

The issue was caused by several missing components in your bot assignment system:

1. **No Agent State Management**: The system lacked functionality to monitor and change agent status
2. **Missing Dialer Level Integration**: No connection between dialer level changes and agent status
3. **Incomplete Vicidial API Integration**: No methods to set agent status to READY/PAUSED
4. **No Monitoring System**: No automatic correction when agents are in wrong state

## ✅ **Solution Implemented**

### **1. Enhanced Vicidial Service (`vicidialService.js`)**

Added three critical methods:

#### `setAgentStatus(sessionId, status, pauseCode)`
- Sets agent status to READY, PAUSED, etc.
- Uses multiple approaches: form submission, API calls, and JavaScript execution
- Handles different Vicidial interface variations

#### `getAgentStatus(sessionId)`
- Retrieves current agent status from Vicidial interface
- Parses page content to determine if agent is READY/PAUSED/INCALL

#### `handleDialerLevelChange(sessionId, newDialerLevel, agentId)`
- Automatically adjusts agent status based on dialer level changes
- **Dialer Level > 0**: Sets agent to READY
- **Dialer Level = 0**: Sets agent to PAUSED

### **2. Enhanced Bot Assignment Service (`botAssignmentService.js`)**

Added comprehensive dialer level management:

#### `setDialerLevel(campaignId, dialerLevel, sessionId)`
- Sets dialer level for a campaign
- Automatically updates all assigned agents' status
- Returns detailed results of status changes

#### `startDialerLevelMonitoring(intervalMs)`
- Continuously monitors agent status every 30 seconds (configurable)
- Auto-corrects agents that are in wrong state
- Ensures agents stay READY when dialer level > 0

#### `forceAgentReady(agentId, sessionId)`
- Manually forces an agent to READY state
- Useful for troubleshooting stuck agents

#### `getAgentsStatusSummary()`
- Provides comprehensive status report for all agents
- Shows current status, dialer levels, and correctness

### **3. New API Endpoints (`routes/botAssignments.js`)**

Added REST API endpoints for dialer level control:

- `POST /api/bot-assignments/dialer-level` - Set dialer level
- `GET /api/bot-assignments/dialer-level/:campaignId` - Get current level
- `POST /api/bot-assignments/agent/:agentId/force-ready` - Force agent ready
- `GET /api/bot-assignments/status-summary` - Get all agent statuses
- `POST /api/bot-assignments/start-monitoring` - Start monitoring
- `POST /api/bot-assignments/stop-monitoring` - Stop monitoring

## 🚀 **How to Use the Solution**

### **Method 1: Automatic (Recommended)**

1. **Start the monitoring system**:
```bash
curl -X POST http://localhost:5000/api/bot-assignments/start-monitoring \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"intervalMs": 30000}'
```

2. **Set dialer level** (this will automatically update agent status):
```bash
curl -X POST http://localhost:5000/api/bot-assignments/dialer-level \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"campaignId": "001", "dialerLevel": 3}'
```

### **Method 2: Manual Force**

If agents are still stuck in PAUSE, force them to READY:
```bash
curl -X POST http://localhost:5000/api/bot-assignments/agent/8024/force-ready \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### **Method 3: Status Monitoring**

Check current status of all agents:
```bash
curl -X GET http://localhost:5000/api/bot-assignments/status-summary \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 🧪 **Testing the Solution**

Run the comprehensive test script:

```bash
# Make sure your backend server is running
npm start

# In another terminal, run the test
node test_dialer_level_fix.js
```

The test will:
1. ✅ Login as admin
2. ✅ Check current agent status  
3. ✅ Increase dialer level to 3 (agents should go READY)
4. ✅ Test force agent ready functionality
5. ✅ Test monitoring system
6. ✅ Decrease dialer level to 0 (agents should go PAUSED)
7. ✅ Reset to normal operation

## 📋 **API Usage Examples**

### Set Dialer Level (Main Solution)
```javascript
const response = await axios.post('/api/bot-assignments/dialer-level', {
  campaignId: '001',
  dialerLevel: 3
}, {
  headers: { 'Authorization': `Bearer ${adminToken}` }
});

console.log(response.data.statusChanges); // Shows agent status changes
```

### Check Agent Status
```javascript
const status = await axios.get('/api/bot-assignments/status-summary', {
  headers: { 'Authorization': `Bearer ${adminToken}` }
});

console.log(status.data.agentStatuses); // Shows all agent details
```

### Force Agent Ready (Emergency Fix)
```javascript
const result = await axios.post('/api/bot-assignments/agent/8024/force-ready', {}, {
  headers: { 'Authorization': `Bearer ${adminToken}` }
});

console.log(result.data.status); // Should show 'READY'
```

## ⚡ **Quick Fix for Immediate Issue**

If your agents are stuck in PAUSE right now:

1. **Start your backend server**:
```bash
cd backend
npm start
```

2. **Run the test/fix script**:
```bash
node test_dialer_level_fix.js
```

3. **Or use curl commands**:
```bash
# Login and get token (replace with your credentials)
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123","userType":"admin"}' \
  | jq -r '.token')

# Force your agent to READY
curl -X POST http://localhost:5000/api/bot-assignments/agent/8024/force-ready \
  -H "Authorization: Bearer $TOKEN"

# Set dialer level to 3
curl -X POST http://localhost:5000/api/bot-assignments/dialer-level \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"campaignId":"001","dialerLevel":3}'
```

## 🔄 **Integration with Your Workflow**

### Auto-start Monitoring
Add this to your server startup (`server.js`):

```javascript
const botAssignmentService = require('./services/botAssignmentService');

// Start monitoring when server starts
setTimeout(() => {
  botAssignmentService.startDialerLevelMonitoring(30000);
  logger.info('Dialer level monitoring started');
}, 5000);
```

### Frontend Integration
You can now add dialer level controls to your frontend:

```javascript
// Set dialer level from your UI
async function setDialerLevel(campaignId, level) {
  const response = await fetch('/api/bot-assignments/dialer-level', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      campaignId,
      dialerLevel: level
    })
  });
  
  const result = await response.json();
  console.log('Status changes:', result.statusChanges);
}
```

## 🚨 **Troubleshooting**

### If agents are still not going READY:

1. **Check agent sessions**:
```bash
curl -X GET http://localhost:5000/api/bot-assignments/status-summary \
  -H "Authorization: Bearer YOUR_TOKEN"
```

2. **Force agents ready manually**:
```bash
curl -X POST http://localhost:5000/api/bot-assignments/agent/AGENT_ID/force-ready \
  -H "Authorization: Bearer YOUR_TOKEN"
```

3. **Enable monitoring**:
```bash
curl -X POST http://localhost:5000/api/bot-assignments/start-monitoring \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### If Vicidial interface is different:
The solution tries multiple approaches to change agent status:
- Form button clicks
- API parameter calls  
- JavaScript function calls
- Direct form submission

If none work, you may need to customize the `setAgentStatus` method based on your specific Vicidial interface.

## 📊 **Expected Results**

After implementing this solution:

✅ **When dialer level increases**: Agents automatically transition from PAUSE to READY
✅ **When dialer level decreases**: Agents automatically transition from READY to PAUSE  
✅ **Continuous monitoring**: System auto-corrects any agents in wrong state
✅ **Manual control**: You can force agents to READY state if needed
✅ **Visibility**: Full status reporting shows exactly what's happening

## 🎯 **Next Steps**

1. **Deploy the solution** by copying the updated files
2. **Run the test script** to verify everything works
3. **Start monitoring** to keep agents in correct state
4. **Monitor logs** to ensure smooth operation
5. **Add to your deployment process** for production

Your dialer level issue should now be completely resolved! 🎉
