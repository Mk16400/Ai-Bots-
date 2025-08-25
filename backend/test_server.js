const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bodyParser = require('body-parser');

// Create a simple test server without Google Cloud dependencies
const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());

// Basic routes
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    message: 'Test server is running'
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password, userType } = req.body;
  
  // Simple test authentication
  if (username === '9999' && password === 'i6yhtrhgfh' && userType === 'admin') {
    res.json({
      success: true,
      token: 'test-admin-token',
      user: {
        username: '9999',
        userType: 'admin'
      }
    });
  } else if (username === '8001' && password === 'hello123' && userType === 'agent') {
    res.json({
      success: true,
      token: 'test-agent-token',
      user: {
        username: '8001',
        userType: 'agent'
      }
    });
  } else {
    res.status(401).json({
      error: 'Invalid credentials'
    });
  }
});

// Mock endpoints for testing
app.get('/api/vicidial/campaigns', (req, res) => {
  res.json({
    success: true,
    campaigns: [
      { id: 'TEST_CAMPAIGN_1', name: 'Test Campaign 1' },
      { id: 'TEST_CAMPAIGN_2', name: 'Test Campaign 2' }
    ]
  });
});

app.get('/api/vicidial/agents', (req, res) => {
  res.json({
    success: true,
    agents: [
      { id: '8001', name: 'Agent 8001', status: 'online' },
      { id: '8002', name: 'Agent 8002', status: 'offline' },
      { id: '8003', name: 'Agent 8003', status: 'online' }
    ]
  });
});

app.get('/api/bots', (req, res) => {
  res.json({
    success: true,
    bots: [
      { 
        id: 'test-bot-1', 
        name: 'Test Bot 1',
        description: 'A test bot',
        isActive: false,
        assignedAgent: null
      }
    ]
  });
});

app.post('/api/bots', (req, res) => {
  const { name, description, voice, script, intents } = req.body;
  
  res.status(201).json({
    success: true,
    bot: {
      id: 'test-bot-' + Date.now(),
      name,
      description,
      voice,
      script,
      intents,
      isActive: false,
      assignedAgent: null,
      createdAt: new Date().toISOString()
    }
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Test server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

module.exports = app;
