#!/usr/bin/env node

const axios = require('axios');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// Configuration
const CONFIG = {
  SERVER_URL: 'http://localhost:5000',
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'admin123',
  AGENT_ID: '1001',
  AGENT_PASSWORD: process.env.VICIDIAL_AGENT_PASSWORD || 'hello123',
  VICIDIAL_URL: 'http://138.201.82.40/agc/vicidial.php',
  CAMPAIGN_ID: '001',
  BOT_ID: 'bot_001'
};

// Global state
let authToken = null;
let browser = null;
let logFile = null;

// Initialize logging
function initializeLogging() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  logFile = path.join(__dirname, `automation_log_${timestamp}.txt`);
  log('=== ALPHONIC BOTS AUTOMATION STARTED ===', 'SYSTEM');
  log(`Configuration: ${JSON.stringify(CONFIG, null, 2)}`, 'CONFIG');
}

// Enhanced logging function
function log(message, level = 'INFO', data = null) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${level}] ${message}`;
  
  console.log(logMessage);
  
  if (logFile) {
    const fullMessage = data ? `${logMessage}\n${JSON.stringify(data, null, 2)}\n` : `${logMessage}\n`;
    fs.appendFileSync(logFile, fullMessage);
  }
}

// HTTP request helper with better error handling
async function makeRequest(method, endpoint, data = null, useAuth = true, timeout = 30000) {
  const url = `${CONFIG.SERVER_URL}${endpoint}`;
  
  const config = {
    method,
    url,
    timeout,
    headers: {
      'Content-Type': 'application/json'
    }
  };

  if (data) {
    config.data = data;
  }

  if (useAuth && authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }

  log(`Making ${method} request to ${endpoint}`, 'REQUEST', useAuth ? { useAuth: true } : { useAuth: false });
  
  try {
    const response = await axios(config);
    log(`Request successful: ${response.status}`, 'SUCCESS');
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    const errorInfo = {
      status: error.response?.status,
      message: error.response?.data?.message || error.message,
      details: error.response?.data
    };
    log(`Request failed: ${endpoint}`, 'ERROR', errorInfo);
    return { 
      success: false, 
      error: error.response?.data || error.message, 
      status: error.response?.status 
    };
  }
}

// Test unauthenticated endpoints first
async function testUnauthenticatedEndpoints() {
  log('=== TESTING UNAUTHENTICATED ENDPOINTS ===', 'PHASE');
  
  const unauthenticatedTests = [
    { method: 'GET', endpoint: '/health', description: 'Health check' },
    { method: 'GET', endpoint: '/api/health', description: 'API Health check' },
    { method: 'GET', endpoint: '/api/bot-activation-status', description: 'Bot activation status' },
    { method: 'GET', endpoint: '/api/diagnostic/quick', description: 'Quick diagnostic' },
    { method: 'GET', endpoint: '/api/status-with-autofix', description: 'Status with auto-fix' }
  ];

  for (const test of unauthenticatedTests) {
    log(`Testing ${test.description}...`, 'TEST');
    const result = await makeRequest(test.method, test.endpoint, null, false);
    
    if (result.success) {
      log(`✅ ${test.description}: SUCCESS`, 'SUCCESS', result.data);
    } else {
      log(`❌ ${test.description}: FAILED`, 'ERROR', result.error);
    }
  }
}

// Attempt authentication
async function authenticate() {
  log('=== ATTEMPTING AUTHENTICATION ===', 'PHASE');
  
  const loginData = {
    username: CONFIG.ADMIN_USERNAME,
    password: CONFIG.ADMIN_PASSWORD
  };

  log('Attempting admin login...', 'AUTH');
  const result = await makeRequest('POST', '/api/auth/login', loginData, false);
  
  if (result.success && result.data.token) {
    authToken = result.data.token;
    log('✅ Authentication successful!', 'SUCCESS', { 
      token: authToken.substring(0, 20) + '...',
      userType: result.data.user?.userType 
    });
    return true;
  } else {
    log('❌ Authentication failed!', 'ERROR', result.error);
    return false;
  }
}

// Test authenticated endpoints
async function testAuthenticatedEndpoints() {
  log('=== TESTING AUTHENTICATED ENDPOINTS ===', 'PHASE');
  
  if (!authToken) {
    log('❌ No auth token available - skipping authenticated tests', 'ERROR');
    return false;
  }

  const authenticatedTests = [
    { method: 'GET', endpoint: '/api/bots', description: 'Get all bots' },
    { method: 'GET', endpoint: '/api/agents', description: 'Get all agents' },
    { method: 'GET', endpoint: '/api/campaigns', description: 'Get all campaigns' }
  ];

  for (const test of authenticatedTests) {
    log(`Testing ${test.description}...`, 'TEST');
    const result = await makeRequest(test.method, test.endpoint, null, true);
    
    if (result.success) {
      log(`✅ ${test.description}: SUCCESS`, 'SUCCESS', result.data);
    } else {
      log(`❌ ${test.description}: FAILED`, 'ERROR', result.error);
    }
  }
  
  return true;
}

// Check if bots exist, create if needed
async function ensureBotExists() {
  log('=== ENSURING BOT EXISTS ===', 'PHASE');
  
  if (!authToken) {
    log('❌ Cannot create bot without authentication', 'ERROR');
    return false;
  }

  // Check if bot exists
  const checkResult = await makeRequest('GET', `/api/bots/${CONFIG.BOT_ID}`, null, true);
  
  if (checkResult.success) {
    log('✅ Bot already exists', 'SUCCESS', checkResult.data);
    return true;
  }

  // Create bot if it doesn't exist
  log('Bot does not exist, creating new bot...', 'INFO');
  
  const botData = {
    id: CONFIG.BOT_ID,
    name: 'Test Bot',
    description: 'Automated test bot',
    voice: 'en-US-Standard-A',
    script: 'Hello! Thank you for calling. How can I help you today?',
    ttsConfig: {
      speed: 1.0,
      volume: 0.8
    },
    sttConfig: {
      language: 'en-US'
    },
    intents: [
      {
        name: 'greeting',
        keywords: ['hello', 'hi', 'hey'],
        action: 'respond_greeting'
      }
    ]
  };

  const createResult = await makeRequest('POST', '/api/bots', botData, true);
  
  if (createResult.success) {
    log('✅ Bot created successfully!', 'SUCCESS', createResult.data);
    return true;
  } else {
    log('❌ Failed to create bot', 'ERROR', createResult.error);
    return false;
  }
}

// Test bot assignment using both methods
async function testBotAssignment() {
  log('=== TESTING BOT ASSIGNMENT ===', 'PHASE');
  
  // Test quick assignment first (unauthenticated)
  log('Testing quick assignment...', 'TEST');
  const quickAssignData = {
    botId: CONFIG.BOT_ID,
    agentId: CONFIG.AGENT_ID,
    campaignId: CONFIG.CAMPAIGN_ID
  };
  
  const quickResult = await makeRequest('POST', '/api/quick-assign', quickAssignData, false);
  
  if (quickResult.success) {
    log('✅ Quick assignment successful!', 'SUCCESS', quickResult.data);
    return true;
  } else {
    log(`❌ Quick assignment failed: ${quickResult.error?.message || 'Unknown error'}`, 'ERROR', quickResult.error);
  }

  // Try enhanced assignment if authenticated
  if (authToken) {
    log('Testing enhanced assignment with activation...', 'TEST');
    const enhancedData = {
      agentId: CONFIG.AGENT_ID,
      campaignId: CONFIG.CAMPAIGN_ID,
      agentPassword: CONFIG.AGENT_PASSWORD
    };
    
    const enhancedResult = await makeRequest('POST', `/api/bots/${CONFIG.BOT_ID}/assign-with-activation`, enhancedData, false);
    
    if (enhancedResult.success) {
      log('✅ Enhanced assignment successful!', 'SUCCESS', enhancedResult.data);
      return true;
    } else {
      log(`❌ Enhanced assignment failed: ${enhancedResult.error?.message || 'Unknown error'}`, 'ERROR', enhancedResult.error);
    }
  }
  
  return false;
}

// Test agent status and activation
async function testAgentActivation() {
  log('=== TESTING AGENT ACTIVATION ===', 'PHASE');
  
  // Test agent ready API
  log(`Testing agent ready API for agent ${CONFIG.AGENT_ID}...`, 'TEST');
  const readyTest = await makeRequest('POST', `/api/test-agent-ready/${CONFIG.AGENT_ID}`, {}, false);
  
  if (readyTest.success) {
    log('✅ Agent ready API test successful!', 'SUCCESS', readyTest.data);
  } else {
    log('❌ Agent ready API test failed', 'ERROR', readyTest.error);
  }

  // Test aggressive activation
  log(`Testing aggressive activation for agent ${CONFIG.AGENT_ID}...`, 'TEST');
  const aggressiveTest = await makeRequest('POST', `/api/aggressive-activate/${CONFIG.AGENT_ID}`, {}, false);
  
  if (aggressiveTest.success) {
    log('✅ Aggressive activation successful!', 'SUCCESS', aggressiveTest.data);
  } else {
    log('❌ Aggressive activation failed', 'ERROR', aggressiveTest.error);
  }

  // Force agent ready
  log(`Testing force agent ready for agent ${CONFIG.AGENT_ID}...`, 'TEST');
  const forceReadyTest = await makeRequest('POST', `/api/force-agent-ready/${CONFIG.AGENT_ID}`, {}, false);
  
  if (forceReadyTest.success) {
    log('✅ Force agent ready successful!', 'SUCCESS', forceReadyTest.data);
  } else {
    log('❌ Force agent ready failed', 'ERROR', forceReadyTest.error);
  }
}

// Check system status
async function checkSystemStatus() {
  log('=== CHECKING SYSTEM STATUS ===', 'PHASE');
  
  const statusResult = await makeRequest('GET', '/api/bot-activation-status', null, false);
  
  if (statusResult.success) {
    log('✅ System status retrieved successfully!', 'SUCCESS', statusResult.data);
    
    if (statusResult.data.agentStatuses) {
      log(`Found ${statusResult.data.agentStatuses.length} agents in system:`, 'INFO');
      statusResult.data.agentStatuses.forEach(agent => {
        log(`  Agent ${agent.agentId}: ${agent.currentStatus} (Should be: ${agent.shouldBeReady ? 'READY' : 'N/A'})`, 'INFO');
      });
    }
  } else {
    log('❌ Failed to retrieve system status', 'ERROR', statusResult.error);
  }
}

// Launch Puppeteer for agent login automation
async function launchBrowser() {
  log('=== LAUNCHING BROWSER FOR AGENT LOGIN ===', 'PHASE');
  
  try {
    browser = await puppeteer.launch({ 
      headless: false,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      defaultViewport: { width: 1280, height: 720 }
    });
    log('✅ Browser launched successfully', 'SUCCESS');
    return true;
  } catch (error) {
    log('❌ Failed to launch browser', 'ERROR', error);
    return false;
  }
}

// Perform agent login via Puppeteer
async function performAgentLogin() {
  log('=== PERFORMING AGENT LOGIN VIA PUPPETEER ===', 'PHASE');
  
  if (!browser) {
    log('❌ Browser not available for agent login', 'ERROR');
    return false;
  }

  try {
    const page = await browser.newPage();
    
    log(`Navigating to Vicidial: ${CONFIG.VICIDIAL_URL}`, 'INFO');
    await page.goto(CONFIG.VICIDIAL_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    
    log('Page loaded, attempting login...', 'INFO');
    
    // Fill login form
    await page.waitForSelector('input[name="VD_login"]', { timeout: 10000 });
    await page.type('input[name="VD_login"]', CONFIG.AGENT_ID);
    await page.type('input[name="VD_pass"]', CONFIG.AGENT_PASSWORD);
    await page.type('input[name="VD_campaign"]', CONFIG.CAMPAIGN_ID);
    
    // Submit login
    await page.click('input[type="submit"]');
    
    log('Login submitted, waiting for response...', 'INFO');
    await page.waitForTimeout(5000);
    
    // Check if login was successful
    const currentUrl = page.url();
    if (currentUrl.includes('vicidial.php') && !currentUrl.includes('BAD')) {
      log('✅ Agent login appears successful!', 'SUCCESS', { url: currentUrl });
      
      // Keep page open for monitoring
      log('Keeping browser open for agent session monitoring...', 'INFO');
      return true;
    } else {
      log('❌ Agent login may have failed', 'ERROR', { url: currentUrl });
      return false;
    }
    
  } catch (error) {
    log('❌ Error during agent login', 'ERROR', error);
    return false;
  }
}

// Run comprehensive system test
async function runComprehensiveTest() {
  log('=== RUNNING COMPREHENSIVE SYSTEM TEST ===', 'PHASE');
  
  const testResult = await makeRequest('GET', '/api/diagnostic/comprehensive', null, false);
  
  if (testResult.success) {
    log('✅ Comprehensive diagnostic completed!', 'SUCCESS', testResult.data);
  } else {
    log('❌ Comprehensive diagnostic failed', 'ERROR', testResult.error);
  }
}

// Cleanup function
async function cleanup() {
  log('=== CLEANUP ===', 'PHASE');
  
  if (browser) {
    await browser.close();
    log('Browser closed', 'INFO');
  }
  
  log('=== AUTOMATION COMPLETED ===', 'SYSTEM');
  log(`Full log saved to: ${logFile}`, 'INFO');
}

// Main execution
async function main() {
  try {
    initializeLogging();
    
    // Step 1: Test unauthenticated endpoints
    await testUnauthenticatedEndpoints();
    
    // Step 2: Attempt authentication
    const authSuccess = await authenticate();
    
    // Step 3: Test authenticated endpoints (if auth successful)
    if (authSuccess) {
      await testAuthenticatedEndpoints();
      await ensureBotExists();
    }
    
    // Step 4: Test bot assignment
    await testBotAssignment();
    
    // Step 5: Test agent activation
    await testAgentActivation();
    
    // Step 6: Check system status
    await checkSystemStatus();
    
    // Step 7: Launch browser and perform agent login
    const browserLaunched = await launchBrowser();
    if (browserLaunched) {
      await performAgentLogin();
    }
    
    // Step 8: Run comprehensive test
    await runComprehensiveTest();
    
    log('=== ALL TESTS COMPLETED ===', 'SYSTEM');
    
  } catch (error) {
    log('❌ Fatal error in main execution', 'FATAL', error);
  } finally {
    // Don't auto-cleanup if browser is open for monitoring
    if (!browser) {
      await cleanup();
    } else {
      log('Browser kept open for monitoring. Close manually when done.', 'INFO');
    }
  }
}

// Handle process signals
process.on('SIGINT', async () => {
  log('Received SIGINT, cleaning up...', 'SYSTEM');
  await cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  log('Received SIGTERM, cleaning up...', 'SYSTEM');
  await cleanup();
  process.exit(0);
});

// Run the automation
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, makeRequest, authenticate };
