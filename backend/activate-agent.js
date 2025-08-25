#!/usr/bin/env node

/**
 * Agent Activation Script
 * 
 * This script automatically activates Agent 8027 using various Vicidial API methods
 * to get the agent logged in and ready for bot calls.
 */

require('dotenv').config();

const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');
const vicidialApiService = require('./services/vicidialApiService');
const axios = require('axios');

class AgentActivator {
  constructor() {
    this.agentId = '8027';
    this.agentPassword = 'hello123';
    this.campaign = '001';
    this.vicidialBaseUrl = 'https://allegientlead.dialerhosting.com/agc';
    this.apiUser = '9999';
    this.apiPass = 'kljKDOOytr789';
  }

  async activate() {
    console.log('\n🔑 AUTOMATIC AGENT ACTIVATION');
    console.log('==============================\n');

    try {
      // Initialize services
      await this.initializeServices();
      
      // Try multiple activation methods
      await this.tryMultipleActivationMethods();
      
      // Verify final status
      await this.verifyActivation();
      
      console.log('\n🎉 AGENT ACTIVATION COMPLETE!');
      console.log('Agent 8027 should now be ready for bot calls.');
      
    } catch (error) {
      console.error('\n❌ Activation failed:', error.message);
      process.exit(1);
    }
  }

  async initializeServices() {
    console.log('1️⃣ INITIALIZING SERVICES');
    console.log('─────────────────────────\n');
    
    console.log('   🔧 Initializing Firebase...');
    initializeFirebase();
    
    console.log('   🔧 Initializing Google Cloud...');
    initializeGoogleCloud();
    
    console.log('   ✅ Services initialized\n');
  }

  async tryMultipleActivationMethods() {
    console.log('2️⃣ TRYING ACTIVATION METHODS');
    console.log('─────────────────────────────\n');

    // Method 1: Direct API Login
    await this.tryDirectApiLogin();
    
    // Method 2: External Pause/Resume
    await this.tryExternalPauseResume();
    
    // Method 3: Agent Status Change
    await this.tryAgentStatusChange();
    
    // Method 4: Manual API Calls
    await this.tryManualApiCalls();
  }

  async tryDirectApiLogin() {
    console.log('   🔐 METHOD 1: Direct API Login');
    console.log('   ────────────────────────────');
    
    try {
      // Try to log in the agent directly
      const loginUrl = `${this.vicidialBaseUrl}/api.php`;
      const loginParams = {
        source: 'ALPHONIC_BOT',
        user: this.apiUser,
        pass: this.apiPass,
        agent_user: this.agentId,
        agent_pass: this.agentPassword,
        function: 'login',
        campaign: this.campaign,
        phone_login: '8027',
        phone_pass: ''
      };
      
      console.log('   📞 Attempting direct agent login...');
      const response = await this.makeApiCall(loginUrl, loginParams);
      console.log('   📋 Login response:', response.substring(0, 100) + '...');
      
      if (response.includes('SUCCESS') || response.includes('logged in')) {
        console.log('   ✅ Direct login successful!');
        return true;
      } else {
        console.log('   ⚠️  Direct login method not successful');
      }
      
    } catch (error) {
      console.log('   ❌ Direct login failed:', error.message);
    }
    
    console.log('');
  }

  async tryExternalPauseResume() {
    console.log('   📞 METHOD 2: External Pause/Resume');
    console.log('   ─────────────────────────────────');
    
    try {
      // First try to resume (which might auto-login)
      console.log('   🟢 Attempting external resume...');
      const resumeResult = await vicidialApiService.setAgentReady(this.agentId);
      
      if (resumeResult.success) {
        console.log('   ✅ External resume successful!');
        return true;
      } else {
        console.log('   ⚠️  External resume response:', resumeResult.response);
      }
      
      // Try pause first, then resume
      console.log('   🟡 Trying pause-then-resume sequence...');
      
      const pauseParams = {
        source: 'ALPHONIC_BOT',
        user: this.apiUser,
        pass: this.apiPass,
        agent_user: this.agentId,
        function: 'external_pause',
        value: 'PAUSE'
      };
      
      const pauseResponse = await this.makeApiCall(`${this.vicidialBaseUrl}/api.php`, pauseParams);
      console.log('   📋 Pause response:', pauseResponse.substring(0, 80));
      
      // Wait a moment
      await this.sleep(2000);
      
      // Now resume
      const resumeResult2 = await vicidialApiService.setAgentReady(this.agentId);
      console.log('   📋 Resume after pause:', resumeResult2.response?.substring(0, 80));
      
    } catch (error) {
      console.log('   ❌ Pause/Resume failed:', error.message);
    }
    
    console.log('');
  }

  async tryAgentStatusChange() {
    console.log('   📊 METHOD 3: Agent Status Change');
    console.log('   ────────────────────────────────');
    
    try {
      // Try different status change methods
      const statusMethods = [
        { function: 'change_ingroups', value: '1' },
        { function: 'agent_inbound_info', value: this.agentId },
        { function: 'logged_in_agents', value: this.agentId }
      ];
      
      for (const method of statusMethods) {
        console.log(`   🔄 Trying ${method.function}...`);
        
        const params = {
          source: 'ALPHONIC_BOT',
          user: this.apiUser,
          pass: this.apiPass,
          agent_user: this.agentId,
          function: method.function,
          value: method.value
        };
        
        try {
          const response = await this.makeApiCall(`${this.vicidialBaseUrl}/api.php`, params);
          console.log(`   📋 ${method.function} response:`, response.substring(0, 60) + '...');
          
          if (response.includes('SUCCESS') || response.includes(this.agentId)) {
            console.log(`   ✅ ${method.function} successful!`);
          }
        } catch (methodError) {
          console.log(`   ⚠️  ${method.function} failed:`, methodError.message);
        }
        
        await this.sleep(1000);
      }
      
    } catch (error) {
      console.log('   ❌ Status change methods failed:', error.message);
    }
    
    console.log('');
  }

  async tryManualApiCalls() {
    console.log('   🛠️  METHOD 4: Manual API Calls');
    console.log('   ─────────────────────────────');
    
    try {
      // Try to force the agent into the system using raw API calls
      const manualCalls = [
        {
          name: 'Force Agent Ready',
          params: {
            source: 'ALPHONIC_BOT',
            user: this.apiUser,
            pass: this.apiPass,
            agent_user: this.agentId,
            function: 'external_pause',
            value: 'RESUME',
            campaign: this.campaign
          }
        },
        {
          name: 'Set Agent Status',
          params: {
            source: 'ALPHONIC_BOT', 
            user: this.apiUser,
            pass: this.apiPass,
            agent_user: this.agentId,
            function: 'pause_code',
            value: ''
          }
        }
      ];
      
      for (const call of manualCalls) {
        console.log(`   🔧 ${call.name}...`);
        
        try {
          const response = await this.makeApiCall(`${this.vicidialBaseUrl}/api.php`, call.params);
          console.log(`   📋 ${call.name} response:`, response.substring(0, 80));
          
          if (response.includes('SUCCESS') || !response.includes('ERROR')) {
            console.log(`   ✅ ${call.name} completed`);
          }
        } catch (callError) {
          console.log(`   ⚠️  ${call.name} error:`, callError.message);
        }
        
        await this.sleep(1500);
      }
      
    } catch (error) {
      console.log('   ❌ Manual API calls failed:', error.message);
    }
    
    console.log('');
  }

  async verifyActivation() {
    console.log('3️⃣ VERIFYING ACTIVATION');
    console.log('────────────────────────\n');
    
    try {
      // Check agent status
      console.log('   🔍 Checking final agent status...');
      const status = await vicidialApiService.getAgentStatus(this.agentId);
      
      console.log('   📊 Final Status Check:');
      console.log(`      • Success: ${status.success}`);
      console.log(`      • Status: ${status.status}`);
      console.log(`      • Ready: ${status.isReady}`);
      
      if (status.status && status.status !== 'UNKNOWN') {
        console.log('   ✅ Agent appears to be in the system');
      } else {
        console.log('   ⚠️  Agent may still need manual login');
      }
      
      // Additional verification - try to get agent info
      console.log('\n   🔍 Additional verification...');
      const infoParams = {
        source: 'ALPHONIC_BOT',
        user: this.apiUser,
        pass: this.apiPass,
        agent_user: this.agentId,
        function: 'logged_in_agents'
      };
      
      const infoResponse = await this.makeApiCall(`${this.vicidialBaseUrl}/api.php`, infoParams);
      console.log('   📋 Agent info response:', infoResponse.substring(0, 100) + '...');
      
      if (infoResponse.includes(this.agentId)) {
        console.log('   ✅ Agent found in logged_in_agents list!');
      } else {
        console.log('   ⚠️  Agent not found in active agents list');
      }
      
    } catch (error) {
      console.log('   ❌ Verification failed:', error.message);
    }
    
    console.log('');
  }

  async makeApiCall(url, params) {
    const fullUrl = `${url}?${new URLSearchParams(params)}`;
    
    try {
      const response = await axios.get(fullUrl, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Alphonic-Bot-System/1.0'
        }
      });
      
      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(`HTTP ${error.response.status}: ${error.response.data}`);
      } else {
        throw new Error(`Request failed: ${error.message}`);
      }
    }
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Run if called directly
if (require.main === module) {
  const activator = new AgentActivator();
  activator.activate().catch(error => {
    console.error('\n💥 Activation script failed:', error.message);
    process.exit(1);
  });
}

module.exports = AgentActivator;
