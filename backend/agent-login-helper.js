#!/usr/bin/env node

/**
 * Quick Agent Login Helper & Bot Test
 * 
 * This script:
 * 1. Shows you the agent login status
 * 2. Provides the exact URL and credentials for Puppeteer login  
 * 3. Waits for you to confirm agent is logged in
 * 4. Runs the complete bot test again
 */

require('dotenv').config();

const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');
const vicidialApiService = require('./services/vicidialApiService');
const CompleteFlowTester = require('./test-complete-bot-flow');

class AgentLoginHelper {
  constructor() {
    this.agentId = '8027';
    this.agentPassword = 'hello123';
    this.vicidialUrl = 'https://allegientlead.dialerhosting.com/agc/vicidial.php';
    this.campaigns = ['001', '002'];
  }

  async runHelper() {
    console.log('\n🔑 AGENT LOGIN HELPER & BOT TEST');
    console.log('=================================\n');

    try {
      // Initialize services
      initializeFirebase();
      initializeGoogleCloud();

      // Check current agent status
      await this.checkAgentStatus();

      // Provide login instructions
      await this.providePuppeteerInstructions();

      // Wait for user confirmation
      await this.waitForLoginConfirmation();

      // Run complete bot test
      await this.runCompleteTest();

    } catch (error) {
      console.error('❌ Helper failed:', error.message);
      process.exit(1);
    }
  }

  async checkAgentStatus() {
    console.log('1️⃣ CHECKING CURRENT AGENT STATUS');
    console.log('─────────────────────────────────\n');

    try {
      const agentStatus = await vicidialApiService.isAgentReady(this.agentId);
      
      console.log(`📊 Agent ${this.agentId} Status:`);
      console.log(`   🔍 API Success: ${agentStatus.success}`);
      console.log(`   📈 Status: ${agentStatus.status}`);
      console.log(`   ✅ Is Ready: ${agentStatus.isReady}`);
      
      if (agentStatus.response) {
        console.log(`   📝 Response: ${agentStatus.response.substring(0, 100)}...`);
      }

      if (agentStatus.success && agentStatus.status === 'READY') {
        console.log('\n✅ AGENT IS ALREADY LOGGED IN AND READY!');
        console.log('   🎉 You can skip the login step and go straight to testing!');
        return true;
      } else {
        console.log('\n⚠️  AGENT NEEDS TO BE LOGGED IN');
        console.log('   💡 Follow the instructions below to log in via Puppeteer');
        return false;
      }

    } catch (error) {
      console.log(`❌ Failed to check agent status: ${error.message}`);
      return false;
    }
  }

  async providePuppeteerInstructions() {
    console.log('\n\n2️⃣ PUPPETEER LOGIN INSTRUCTIONS');
    console.log('────────────────────────────────\n');

    console.log('🌐 LOGIN URL:');
    console.log(`   ${this.vicidialUrl}\n`);

    console.log('🔐 CREDENTIALS:');
    console.log(`   👤 Agent: ${this.agentId}`);
    console.log(`   🔑 Password: ${this.agentPassword}`);
    console.log(`   📍 Campaign: ${this.campaigns.join(' or ')}\n`);

    console.log('📋 STEPS TO LOGIN:');
    console.log('   1. Open your Puppeteer automation script');
    console.log('   2. Navigate to the URL above');
    console.log('   3. Enter the credentials above');
    console.log('   4. Select campaign 001 or 002');
    console.log('   5. Complete login process');
    console.log('   6. Set agent status to READY');
    console.log('   7. Come back here and press Enter\n');

    console.log('💡 PUPPETEER EXAMPLE CODE:');
    console.log('```javascript');
    console.log('await page.goto("https://allegientlead.dialerhosting.com/agc/vicidial.php");');
    console.log('await page.type("#user", "8027");');
    console.log('await page.type("#pass", "hello123");');
    console.log('await page.select("#campaign", "001");');
    console.log('await page.click("#submit");');
    console.log('// Wait for login, then set to READY');
    console.log('await page.click("#status_ready");');
    console.log('```\n');
  }

  async waitForLoginConfirmation() {
    console.log('3️⃣ WAITING FOR LOGIN CONFIRMATION');
    console.log('──────────────────────────────────\n');

    console.log('⏳ Please complete the Puppeteer login process above...');
    console.log('   📌 Make sure Agent 8027 is logged in to campaign 001 or 002');
    console.log('   📌 Make sure Agent 8027 status is set to READY');
    console.log('   📌 Press Enter when ready to test bot functionality\n');

    // Wait for user input
    await this.waitForKeyPress();

    // Verify login after user confirmation
    console.log('🔍 Verifying login status...');
    const agentStatus = await vicidialApiService.isAgentReady(this.agentId);
    
    if (agentStatus.success && agentStatus.status === 'READY') {
      console.log('✅ AGENT LOGIN VERIFIED! Agent is READY\n');
      return true;
    } else {
      console.log(`⚠️  Agent status: ${agentStatus.status}`);
      console.log('💡 The bot test will run anyway - some functionality may be limited\n');
      return false;
    }
  }

  async runCompleteTest() {
    console.log('4️⃣ RUNNING COMPLETE BOT TEST');
    console.log('────────────────────────────────\n');

    console.log('🚀 Starting comprehensive bot speaking flow test...\n');
    
    try {
      const tester = new CompleteFlowTester();
      await tester.runCompleteTest();
    } catch (error) {
      console.error('❌ Test failed:', error.message);
      process.exit(1);
    }
  }

  async waitForKeyPress() {
    return new Promise((resolve) => {
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('data', (data) => {
        if (data[0] === 13) { // Enter key
          process.stdin.setRawMode(false);
          process.stdin.pause();
          resolve();
        }
      });
    });
  }
}

// Run if called directly
if (require.main === module) {
  const helper = new AgentLoginHelper();
  helper.runHelper().catch(error => {
    console.error('\n💥 Helper crashed:', error.message);
    process.exit(1);
  });
}

module.exports = AgentLoginHelper;
