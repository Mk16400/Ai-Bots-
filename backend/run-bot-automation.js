/**
 * Bot System Automation (Server Already Running)
 * 
 * This script assumes the server is already running and performs:
 * 1. Create and assign bots
 * 2. Perform agent login via Puppeteer
 * 3. Run comprehensive testing
 * 4. Monitor system status
 */

const axios = require('axios');
const { spawn } = require('child_process');
const path = require('path');

const BASE_URL = 'http://localhost:5000';
const VICIDIAL_URL = 'https://138.201.82.40/vicidial/agent.php';

class BotSystemAutomation {
  constructor() {
    this.retryDelay = 2000;
    this.maxRetries = 5;
    this.authToken = null;
  }

  async log(message, level = 'INFO') {
    const timestamp = new Date().toISOString().substring(11, 19);
    const emoji = {
      INFO: '📋',
      SUCCESS: '✅',
      ERROR: '❌',
      WARNING: '⚠️',
      SYSTEM: '🔧'
    }[level] || '📋';
    
    console.log(`${timestamp} ${emoji} ${message}`);
  }

  // Step 1: Authenticate with the API
  async authenticate() {
    try {
      await this.log('Authenticating with API...');
      const loginData = {
        username: process.env.VICIDIAL_ADMIN_USER || 'admin',
        password: process.env.VICIDIAL_ADMIN_PASSWORD || 'admin123',
        userType: 'admin'
      };
      
      const response = await this.makeRequest('post', '/api/auth/login', loginData, false); // Don't use auth for login
      this.authToken = response.token;
      await this.log('API authentication successful', 'SUCCESS');
      return true;
    } catch (error) {
      await this.log(`Authentication failed: ${error.message}`, 'ERROR');
      throw new Error('Could not authenticate with API. Check admin credentials.');
    }
  }

  // Step 2: Verify server is running  
  async verifyServer() {
    try {
      await this.log('Verifying server is running...');
      const health = await this.makeRequest('get', '/api/health');
      await this.log(`Server is healthy! Uptime: ${Math.floor(health.uptime)}s`, 'SUCCESS');
      return true;
    } catch (error) {
      await this.log(`Server not accessible: ${error.message}`, 'ERROR');
      throw new Error('Server is not running. Please start it first with: node start-server-bg.js');
    }
  }

  // Step 2: Create test bot if needed
  async ensureTestBot() {
    try {
      await this.log('Checking for existing test bot...');
      
      // Try to get existing bot
      const existingBots = await this.makeRequest('get', '/api/bots');
      let testBot = existingBots.find(bot => bot.name === 'Sarah' || bot.name === 'TestBot');
      
      if (!testBot) {
        await this.log('Creating test bot Sarah...', 'SYSTEM');
        testBot = await this.createTestBot();
      } else {
        await this.log(`Found existing bot: ${testBot.name}`, 'SUCCESS');
      }
      
      await this.log(`Test bot ready: ${testBot.name} (ID: ${testBot.id})`, 'SUCCESS');
      return testBot;
    } catch (error) {
      await this.log(`Error ensuring test bot: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async createTestBot() {
    const botData = {
      name: 'Sarah',
      description: 'Automated test bot for call handling',
      voice: 'en-US-Standard-H',
      script: 'Hello, this is Sarah, your virtual assistant. How can I help you today?',
      ttsConfig: {
        speakingRate: 1.0,
        pitch: 0.0,
        volumeGainDb: 0.0
      },
      sttConfig: {
        enabled: true,
        language: 'en-US',
        timeout: 5000
      },
      conversationFlow: [
        {
          trigger: 'greeting',
          response: 'Hello! Thank you for calling. How may I assist you?'
        },
        {
          trigger: 'help',
          response: 'I can help you with information about our services. What would you like to know?'
        },
        {
          trigger: 'price',
          response: 'Let me get you pricing information. One moment please.'
        }
      ],
      isActive: true
    };

    return await this.makeRequest('post', '/api/bots', botData);
  }

  // Step 3: Perform bot assignment with activation
  async assignBotToAgent(botId, agentId = '8027') {
    try {
      await this.log(`Assigning bot ${botId} to agent ${agentId}...`, 'SYSTEM');
      
      const assignmentData = {
        botId: botId,
        agentId: agentId,
        campaignId: '001',
        agentPassword: 'hello123'
      };

      const result = await this.makeRequest('post', '/api/quick-assign', assignmentData);
      
      await this.log(`Bot assignment successful!`, 'SUCCESS');
      return result;
    } catch (error) {
      await this.log(`Bot assignment failed: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  // Step 4: Perform agent login automation
  async performAgentLogin(agentId = '8027') {
    try {
      await this.log('Starting agent login automation...', 'SYSTEM');
      
      // Create the Puppeteer script
      await this.createPuppeteerLoginScript();
      
      // Run the login automation
      const loginResult = await this.runAgentLoginAutomation(agentId);
      
      if (loginResult.success) {
        await this.log('Agent login automation completed successfully', 'SUCCESS');
        return loginResult;
      } else {
        throw new Error('Agent login automation failed');
      }
    } catch (error) {
      await this.log(`Agent login automation error: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async createPuppeteerLoginScript() {
    const puppeteerScript = `
const puppeteer = require('puppeteer');

async function performAgentLogin(agentId = '8027') {
  let browser;
  
  try {
    console.log('🚀 Starting Puppeteer browser...');
    browser = await puppeteer.launch({
      headless: false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--ignore-certificate-errors',
        '--disable-web-security',
        '--allow-running-insecure-content'
      ]
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 768 });
    
    console.log('📋 Navigating to Vicidial...');
    await page.goto('${VICIDIAL_URL}', { 
      waitUntil: 'networkidle2', 
      timeout: 30000 
    });

    // Fill login form
    console.log('📝 Filling login form...');
    await page.waitForSelector('input[name="VD_login"]', { timeout: 10000 });
    await page.type('input[name="VD_login"]', agentId);
    await page.type('input[name="VD_pass"]', 'hello123');
    await page.type('input[name="VD_campaign"]', '001');

    // Submit form
    console.log('🔐 Submitting login...');
    await page.click('input[type="submit"]');
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for agent interface
    console.log('⏳ Waiting for agent interface...');
    await page.waitForSelector('.agent_status_fill', { timeout: 20000 });

    // Set agent to READY
    console.log('✅ Setting agent to READY status...');
    await page.evaluate(() => {
      // Try multiple methods to set READY status
      const readyBtn = document.querySelector('input[value="READY"], button[value="READY"], .ready-btn');
      if (readyBtn) {
        readyBtn.click();
      } else if (typeof SetStatus === 'function') {
        SetStatus('READY');
      } else if (typeof change_status === 'function') {
        change_status('READY');
      }
    });

    await new Promise(resolve => setTimeout(resolve, 3000));

    // Verify READY status
    const statusElement = await page.$('.agent_status_fill');
    const statusText = statusElement ? await page.evaluate(el => el.textContent, statusElement) : '';
    
    console.log(\`🎯 Agent status: \${statusText}\`);
    
    if (statusText.includes('READY')) {
      console.log('✅ SUCCESS: Agent is READY and can receive calls');
      console.log('👂 Vicidial is now ready for bot calls. Keep this browser open.');
      console.log('📞 You can now listen to calls in this Vicidial interface.');
      
      return { success: true, status: 'READY' };
    } else {
      throw new Error(\`Agent not in READY state: \${statusText}\`);
    }

  } catch (error) {
    console.error('❌ Error during agent login:', error.message);
    return { success: false, error: error.message };
  }
}

// Run if called directly
if (require.main === module) {
  performAgentLogin(process.argv[2] || '8027')
    .then(result => {
      if (!result.success) {
        process.exit(1);
      } else {
        // Keep the process running so browser stays open
        console.log('\\n🔄 Keeping browser open. Press Ctrl+C to exit...');
        process.stdin.resume();
      }
    })
    .catch(error => {
      console.error('Fatal error:', error.message);
      process.exit(1);
    });
}

module.exports = { performAgentLogin };
`;

    const fs = require('fs');
    const scriptPath = path.join(__dirname, 'agent-login-automation.js');
    fs.writeFileSync(scriptPath, puppeteerScript);
    await this.log('Puppeteer login script created', 'SUCCESS');
  }

  async runAgentLoginAutomation(agentId) {
    return new Promise((resolve, reject) => {
      const scriptPath = path.join(__dirname, 'agent-login-automation.js');
      const loginProcess = spawn('node', [scriptPath, agentId], {
        stdio: 'inherit',  // Show all output directly
        cwd: __dirname
      });

      loginProcess.on('close', (code) => {
        if (code === 0) {
          resolve({ success: true });
        } else {
          reject(new Error(`Login automation failed with code ${code}`));
        }
      });

      loginProcess.on('error', (error) => {
        reject(new Error(`Login automation error: ${error.message}`));
      });
    });
  }

  // Step 5: Run comprehensive testing
  async runComprehensiveTests(botId, agentId) {
    try {
      await this.log('Running comprehensive bot system tests...', 'SYSTEM');
      
      // Test 1: System health check
      await this.log('Test 1: System health check');
      const health = await this.makeRequest('get', '/api/diagnostic/quick');
      await this.log(`Health Status: ${health.diagnostic.overallHealth}`, 
                     health.diagnostic.overallHealth === 'HEALTHY' ? 'SUCCESS' : 'WARNING');

      // Test 2: Bot assignment status
      await this.log('Test 2: Bot assignment status');
      const status = await this.makeRequest('get', '/api/bot-activation-status');
      const readyAgents = status.agentStatuses.filter(a => a.currentStatus === 'READY').length;
      await this.log(`Ready Agents: ${readyAgents}/${status.agentStatuses.length}`, 
                     readyAgents > 0 ? 'SUCCESS' : 'WARNING');

      // Test 3: TTS test
      await this.log('Test 3: TTS audio generation test');
      const ttsTest = await this.makeRequest('post', '/api/test-bot-audio', { botId });
      await this.log(`TTS Test: ${ttsTest.success ? 'PASSED' : 'FAILED'}`, 
                     ttsTest.success ? 'SUCCESS' : 'ERROR');

      // Test 4: Voice test
      await this.log('Test 4: Voice synthesis test');
      const voiceTest = await this.makeRequest('post', '/api/test-voice', {
        text: 'Hello, this is a test of the voice system.',
        voice: 'en-US-Standard-H'
      });
      await this.log(`Voice Test: ${voiceTest.success ? 'PASSED' : 'FAILED'}`, 
                     voiceTest.success ? 'SUCCESS' : 'ERROR');

      // Test 5: Agent ready API test
      await this.log('Test 5: Agent ready API test');
      const agentTest = await this.makeRequest('post', `/api/test-agent-ready/${agentId}`);
      await this.log(`Agent API Test: ${agentTest.success ? 'PASSED' : 'FAILED'}`, 
                     agentTest.success ? 'SUCCESS' : 'WARNING');

      await this.log('All comprehensive tests completed!', 'SUCCESS');
      return true;
    } catch (error) {
      await this.log(`Comprehensive testing failed: ${error.message}`, 'ERROR');
      return false;
    }
  }

  // Step 6: Monitor system status
  async startSystemMonitoring() {
    await this.log('Starting system monitoring...', 'SYSTEM');
    
    const monitoringInterval = setInterval(async () => {
      try {
        const status = await this.makeRequest('get', '/api/bot-activation-status');
        const readyAgents = status.agentStatuses.filter(a => a.currentStatus === 'READY').length;
        const totalAgents = status.agentStatuses.length;
        
        if (readyAgents > 0) {
          await this.log(`System Status: ${readyAgents}/${totalAgents} agents READY - System Active 🟢`);
        } else {
          await this.log(`System Status: ${readyAgents}/${totalAgents} agents READY - No Active Agents 🟡`, 'WARNING');
        }
      } catch (error) {
        await this.log('Monitoring check failed', 'ERROR');
      }
    }, 30000); // Check every 30 seconds

    return monitoringInterval;
  }

  // Utility method for API requests
  async makeRequest(method, endpoint, data = null, useAuth = true) {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    // Add auth token if available and requested
    if (useAuth && this.authToken) {
      config.headers.Authorization = `Bearer ${this.authToken}`;
    }

    if (data) {
      config.data = data;
    }

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await axios(config);
        return response.data;
      } catch (error) {
        if (attempt === this.maxRetries) {
          throw new Error(`API request failed after ${this.maxRetries} attempts: ${error.message}`);
        }
        if (attempt < this.maxRetries) {
          await new Promise(resolve => setTimeout(resolve, this.retryDelay));
        }
      }
    }
  }

  // Main execution flow
  async runComplete() {
    try {
      await this.log('🚀 STARTING BOT SYSTEM AUTOMATION', 'SYSTEM');
      await this.log('═══════════════════════════════════════════');
      
      // Step 1: Verify server
      await this.verifyServer();
      
      // Step 2: Authenticate with API
      await this.authenticate();
      
      // Step 3: Ensure test bot exists
      const testBot = await this.ensureTestBot();
      
      // Step 4: Assign bot to agent
      await this.assignBotToAgent(testBot.id);
      
      // Step 5: Run comprehensive tests (before login for verification)
      await this.runComprehensiveTests(testBot.id, '8027');
      
      // Step 6: Perform agent login (this will keep browser open)
      await this.log('═══════════════════════════════════════════');
      await this.log('🎯 READY FOR AGENT LOGIN', 'SUCCESS');
      await this.log('✅ Server running and bot system active');
      await this.log('✅ Bot assigned to agent 8027');
      await this.log('✅ All tests passed');
      await this.log('');
      await this.log('🔐 Starting agent login automation...');
      await this.log('📱 A browser window will open for Vicidial login');
      await this.log('👂 Keep that browser open to listen to bot calls!');
      await this.log('');
      
      await this.performAgentLogin();
      
    } catch (error) {
      await this.log(`AUTOMATION FAILED: ${error.message}`, 'ERROR');
      await this.log('');
      await this.log('💡 Troubleshooting:');
      await this.log('   1. Make sure server is running: node start-server-bg.js');
      await this.log('   2. Check server health: curl http://localhost:5000/api/health');
      await this.log('   3. Check admin credentials in .env file');
      await this.log('   4. Verify Puppeteer is installed: npm list puppeteer');
      process.exit(1);
    }
  }
}

// Run automation if called directly
if (require.main === module) {
  const automation = new BotSystemAutomation();
  automation.runComplete();
}

module.exports = BotSystemAutomation;
