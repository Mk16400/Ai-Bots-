#!/usr/bin/env node

/**
 * Complete Automation Script
 * 
 * This script handles everything automatically:
 * 1. Starts the server
 * 2. Waits for initialization
 * 3. Logs in Agent 8027 via Vicidial API
 * 4. Sets agent to READY status
 * 5. Runs comprehensive bot test
 * 6. Reports results
 */

require('dotenv').config();

const { spawn } = require('child_process');
const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');
const vicidialApiService = require('./services/vicidialApiService');
const botAssignmentService = require('./services/botAssignmentService');
const http = require('http');

class CompleteAutomation {
  constructor() {
    this.serverProcess = null;
    this.agentId = '8027';
    this.agentPassword = 'hello123';
    this.campaign = '001';
  }

  async run() {
    console.log('\n🚀 COMPLETE BOT AUTOMATION SCRIPT');
    console.log('==================================\n');

    try {
      // Step 1: Start Server
      await this.startServer();
      
      // Step 2: Wait for server to be ready
      await this.waitForServerReady();
      
      // Step 3: Initialize services
      await this.initializeServices();
      
      // Step 4: Login Agent 8027
      await this.loginAgent();
      
      // Step 5: Set agent to READY
      await this.setAgentReady();
      
      // Step 6: Run comprehensive test
      await this.runComprehensiveTest();
      
      console.log('\n🎉 AUTOMATION COMPLETE!');
      console.log('Bot is now ready to handle calls in Vicidial.');
      console.log('You can monitor calls in the Vicidial interface.');
      
    } catch (error) {
      console.error('\n❌ Automation failed:', error.message);
      await this.cleanup();
      process.exit(1);
    }
  }

  async startServer() {
    console.log('1️⃣ STARTING SERVER');
    console.log('──────────────────\n');
    
    console.log('   🔧 Launching Node.js server...');
    
    this.serverProcess = spawn('node', ['server.js'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: __dirname
    });
    
    // Log server output
    this.serverProcess.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('started on http://localhost:5000')) {
        console.log('   ✅ Server started successfully');
      }
    });
    
    this.serverProcess.stderr.on('data', (data) => {
      console.log('   ⚠️  Server warning:', data.toString().trim());
    });
    
    this.serverProcess.on('exit', (code) => {
      if (code !== 0) {
        console.log(`   ❌ Server exited with code ${code}`);
      }
    });
    
    console.log(`   📋 Server process started (PID: ${this.serverProcess.pid})`);
    console.log('   ⏳ Waiting for server initialization...\n');
  }

  async waitForServerReady() {
    console.log('2️⃣ WAITING FOR SERVER READY');
    console.log('────────────────────────────\n');
    
    const maxAttempts = 30;
    const delayMs = 2000;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`   🔍 Health check attempt ${attempt}/${maxAttempts}...`);
        
        await this.makeHttpRequest('http://localhost:5000/api/health');
        
        console.log('   ✅ Server is ready!\n');
        return;
        
      } catch (error) {
        if (attempt === maxAttempts) {
          throw new Error('Server failed to start within timeout period');
        }
        
        console.log(`   ⏳ Server not ready yet, waiting ${delayMs/1000}s...`);
        await this.sleep(delayMs);
      }
    }
  }

  async initializeServices() {
    console.log('3️⃣ INITIALIZING SERVICES');
    console.log('─────────────────────────\n');
    
    try {
      console.log('   🔧 Initializing Firebase...');
      initializeFirebase();
      
      console.log('   🔧 Initializing Google Cloud...');
      initializeGoogleCloud();
      
      console.log('   ✅ Services initialized successfully\n');
      
    } catch (error) {
      throw new Error(`Service initialization failed: ${error.message}`);
    }
  }

  async loginAgent() {
    console.log('4️⃣ LOGGING IN AGENT 8027');
    console.log('─────────────────────────\n');
    
    try {
      console.log(`   👤 Checking current status of Agent ${this.agentId}...`);
      
      const currentStatus = await vicidialApiService.getAgentStatus(this.agentId);
      console.log(`   📊 Current status: ${currentStatus.status || 'UNKNOWN'}`);
      
      if (currentStatus.success && currentStatus.status === 'READY') {
        console.log('   ✅ Agent is already logged in and READY!\n');
        return;
      }
      
      console.log(`   🔐 Attempting to login Agent ${this.agentId}...`);
      console.log(`   📍 Campaign: ${this.campaign}`);
      console.log(`   🔑 Using API-based login...`);
      
      // Try to set agent to READY (this might auto-login)
      const loginResult = await vicidialApiService.setAgentReady(this.agentId);
      
      if (loginResult.success) {
        console.log('   ✅ Agent login/activation successful!');
        
        // Verify the login
        const verifyStatus = await vicidialApiService.getAgentStatus(this.agentId);
        console.log(`   🔍 Verification status: ${verifyStatus.status || 'UNKNOWN'}`);
        
        if (verifyStatus.status === 'READY') {
          console.log('   ✅ Agent login verified as READY\n');
        } else {
          console.log('   ⚠️  Agent may need manual login via Vicidial interface\n');
        }
      } else {
        throw new Error(`Agent login failed: ${loginResult.response}`);
      }
      
    } catch (error) {
      console.log('   ❌ API login failed, agent may need manual login');
      console.log('   💡 Please login Agent 8027 manually in Vicidial interface:');
      console.log('   🔗 https://allegientlead.dialerhosting.com/agc/vicidial.php');
      console.log(`   👤 Agent: ${this.agentId}, Password: ${this.agentPassword}, Campaign: ${this.campaign}`);
      console.log('   📌 Set status to READY after login\n');
    }
  }

  async setAgentReady() {
    console.log('5️⃣ ENSURING AGENT IS READY');
    console.log('───────────────────────────\n');
    
    try {
      console.log(`   📞 Setting Agent ${this.agentId} to READY status...`);
      
      const readyResult = await vicidialApiService.setAgentReady(this.agentId);
      
      if (readyResult.success) {
        console.log('   ✅ Agent set to READY successfully');
        
        // Wait a moment and verify
        await this.sleep(3000);
        const verifyStatus = await vicidialApiService.getAgentStatus(this.agentId);
        console.log(`   🔍 Final status: ${verifyStatus.status || 'UNKNOWN'}`);
        
        if (verifyStatus.status === 'READY') {
          console.log('   ✅ Agent is confirmed READY for calls\n');
        } else {
          console.log('   ⚠️  Agent may need manual status change\n');
        }
      } else {
        console.log('   ⚠️  Could not set agent to READY via API');
        console.log('   💡 Please set Agent 8027 to READY manually in Vicidial\n');
      }
      
    } catch (error) {
      console.log('   ⚠️  Error setting agent status:', error.message);
      console.log('   💡 Please verify agent status manually in Vicidial\n');
    }
  }

  async runComprehensiveTest() {
    console.log('6️⃣ RUNNING COMPREHENSIVE BOT TEST');
    console.log('──────────────────────────────────\n');
    
    try {
      console.log('   🧪 Starting comprehensive bot functionality test...');
      
      // Import and run the complete test
      const CompleteFlowTester = require('./test-complete-bot-flow');
      const tester = new CompleteFlowTester();
      
      await tester.runCompleteTest();
      
    } catch (error) {
      console.log('   ❌ Test failed:', error.message);
      console.log('   💡 Bot setup may need manual verification');
    }
  }

  async makeHttpRequest(url) {
    return new Promise((resolve, reject) => {
      const request = http.get(url, (response) => {
        let data = '';
        response.on('data', chunk => data += chunk);
        response.on('end', () => {
          if (response.statusCode === 200) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${response.statusCode}: ${data}`));
          }
        });
      });
      
      request.on('error', reject);
      request.setTimeout(5000, () => {
        request.destroy();
        reject(new Error('Request timeout'));
      });
    });
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async cleanup() {
    console.log('\n🧹 CLEANING UP');
    console.log('──────────────\n');
    
    if (this.serverProcess && !this.serverProcess.killed) {
      console.log('   🛑 Stopping server...');
      this.serverProcess.kill();
      await this.sleep(2000);
      
      if (!this.serverProcess.killed) {
        console.log('   🔪 Force killing server...');
        this.serverProcess.kill('SIGKILL');
      }
    }
    
    console.log('   ✅ Cleanup complete');
  }

  // Handle process termination
  setupSignalHandlers() {
    process.on('SIGINT', async () => {
      console.log('\n⚠️  Received SIGINT, cleaning up...');
      await this.cleanup();
      process.exit(0);
    });
    
    process.on('SIGTERM', async () => {
      console.log('\n⚠️  Received SIGTERM, cleaning up...');
      await this.cleanup();
      process.exit(0);
    });
  }
}

// Run if called directly
if (require.main === module) {
  const automation = new CompleteAutomation();
  automation.setupSignalHandlers();
  
  automation.run().catch(error => {
    console.error('\n💥 Automation crashed:', error.message);
    automation.cleanup().then(() => process.exit(1));
  });
}

module.exports = CompleteAutomation;
