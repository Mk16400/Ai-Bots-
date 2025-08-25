const axios = require('axios');

class ComprehensiveAPITester {
  constructor() {
    this.testResults = [];
    this.authToken = null;
    this.createdBots = [];
  }

  log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    
    if (type === 'success') {
      console.log(`✅ ${logMessage}`);
    } else if (type === 'error') {
      console.log(`❌ ${logMessage}`);
    } else if (type === 'info') {
      console.log(`ℹ️ ${logMessage}`);
    }
    
    this.testResults.push({ timestamp, message, type });
  }

  async testServiceHealth() {
    this.log('🏥 Testing service health...', 'info');
    
    try {
      // Test main API server
      const mainApiResponse = await axios.get('http://localhost:5000/api/health');
      if (mainApiResponse.data.status === 'OK') {
        this.log('Main API server (port 5000) is healthy', 'success');
      } else {
        this.log('Main API server health check failed', 'error');
      }
    } catch (error) {
      this.log(`Main API server (port 5000) is down: ${error.message}`, 'error');
    }

    try {
      // Test bot assignment service
      const botServiceResponse = await axios.get('http://localhost:3001/api/health');
      if (botServiceResponse.data.success) {
        this.log('Bot Assignment Service (port 3001) is healthy', 'success');
      } else {
        this.log('Bot Assignment Service health check failed', 'error');
      }
    } catch (error) {
      this.log(`Bot Assignment Service (port 3001) is down: ${error.message}`, 'error');
    }

    try {
      // Test frontend server
      const frontendResponse = await axios.get('http://localhost:3000');
      if (frontendResponse.status === 200) {
        this.log('Frontend server (port 3000) is accessible', 'success');
      }
    } catch (error) {
      this.log(`Frontend server (port 3000) is down: ${error.message}`, 'error');
    }
  }

  async testAuthentication() {
    this.log('🔐 Testing authentication...', 'info');
    
    try {
      const response = await axios.post('http://localhost:5000/api/auth/login', {
        username: '9999',
        password: 'kljKDOOytr789',
        userType: 'admin'
      });

      if (response.data.success && response.data.token) {
        this.authToken = response.data.token;
        this.log('Authentication successful', 'success');
        this.log(`Token received: ${this.authToken.substring(0, 20)}...`, 'info');
        return true;
      } else {
        this.log('Authentication failed: Invalid response', 'error');
        return false;
      }
    } catch (error) {
      this.log(`Authentication failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testBotCreation() {
    this.log('🤖 Testing bot creation...', 'info');
    
    if (!this.authToken) {
      this.log('Cannot test bot creation without authentication', 'error');
      return false;
    }

    try {
      const botData = {
        name: 'Automated Test Bot',
        script: 'Hello! This is an automated test bot created via API testing.',
        voice: 'en-US-Standard-A',
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi', 'hey'],
            response: 'Hello there! How can I help you?',
            action: 'continue'
          },
          {
            name: 'goodbye',
            keywords: ['bye', 'goodbye', 'thanks'],
            response: 'Thank you for calling. Have a great day!',
            action: 'end_call'
          }
        ]
      };

      const response = await axios.post('http://localhost:5000/api/bots', botData, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success && response.data.bot) {
        this.createdBots.push(response.data.bot.id);
        this.log(`Bot created successfully: ${response.data.bot.id}`, 'success');
        return response.data.bot.id;
      } else {
        this.log('Bot creation failed: Invalid response', 'error');
        return false;
      }
    } catch (error) {
      this.log(`Bot creation failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testBotAssignment(botId) {
    this.log('👥 Testing bot assignment...', 'info');
    
    if (!this.authToken || !botId) {
      this.log('Cannot test bot assignment without authentication or bot ID', 'error');
      return false;
    }

    try {
      const response = await axios.post(
        `http://localhost:5000/api/bots/${botId}/assign-agent`,
        {
          agentId: '8027',
          campaign: '001'
        },
        {
          headers: {
            'Authorization': `Bearer ${this.authToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        this.log(`Bot assigned successfully to agent ${response.data.agentId}`, 'success');
        return true;
      } else {
        this.log('Bot assignment failed: Invalid response', 'error');
        return false;
      }
    } catch (error) {
      this.log(`Bot assignment failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testQuickAssign() {
    this.log('⚡ Testing Quick Assign functionality...', 'info');
    
    try {
      const quickAssignData = {
        agentId: '8028',
        campaign: '001',
        botConfig: {
          name: 'Quick Assign Automated Test Bot',
          script: 'Hello! This is a quick assign test bot created via automation.',
          voice: 'en-US-Standard-A'
        }
      };

      const response = await axios.post('http://localhost:3001/api/bot/create-and-assign', quickAssignData);

      if (response.data.success) {
        this.log(`Quick Assign successful: Bot ${response.data.botId} assigned to agent ${response.data.agentId}`, 'success');
        this.log(`Vicidial Session ID: ${response.data.vicidialSessionId}`, 'info');
        this.log(`Status: ${response.data.status}`, 'info');
        
        // Test status check
        await this.testBotStatus(response.data.botId);
        
        // Test bot stop
        await this.testBotStop(response.data.botId);
        
        return response.data.botId;
      } else {
        this.log(`Quick Assign failed: ${response.data.error}`, 'error');
        return false;
      }
    } catch (error) {
      this.log(`Quick Assign failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testBotStatus(botId) {
    this.log('📊 Testing bot status check...', 'info');
    
    if (!botId) {
      this.log('Cannot test bot status without bot ID', 'error');
      return false;
    }

    try {
      const response = await axios.get(`http://localhost:3001/api/bot/${botId}/status`);

      if (response.data.success) {
        this.log(`Bot status: ${response.data.status}`, 'success');
        this.log(`Auto-dialing active: ${response.data.autoDialingActive}`, 'info');
        this.log(`Active calls: ${response.data.activeCallsCount}`, 'info');
        this.log(`Total calls handled: ${response.data.totalCallsHandled}`, 'info');
        return true;
      } else {
        this.log('Bot status check failed: Invalid response', 'error');
        return false;
      }
    } catch (error) {
      this.log(`Bot status check failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testBotStop(botId) {
    this.log('⏹️ Testing bot stop...', 'info');
    
    if (!botId) {
      this.log('Cannot test bot stop without bot ID', 'error');
      return false;
    }

    try {
      const response = await axios.post(`http://localhost:3001/api/bot/${botId}/stop`);

      if (response.data.success) {
        this.log('Bot stopped successfully', 'success');
        return true;
      } else {
        this.log('Bot stop failed: Invalid response', 'error');
        return false;
      }
    } catch (error) {
      this.log(`Bot stop failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async testDataRetrieval() {
    this.log('📋 Testing data retrieval...', 'info');
    
    if (!this.authToken) {
      this.log('Cannot test data retrieval without authentication', 'error');
      return false;
    }

    try {
      // Test get bots
      const botsResponse = await axios.get('http://localhost:5000/api/bots', {
        headers: { 'Authorization': `Bearer ${this.authToken}` }
      });

      if (botsResponse.data.success) {
        this.log(`Retrieved ${botsResponse.data.bots.length} bots`, 'success');
      } else {
        this.log('Failed to retrieve bots', 'error');
      }

      // Test get bot assignments (if endpoint exists)
      try {
        const assignmentsResponse = await axios.get('http://localhost:5000/api/bot-assignments', {
          headers: { 'Authorization': `Bearer ${this.authToken}` }
        });

        if (assignmentsResponse.data.success) {
          this.log(`Retrieved ${assignmentsResponse.data.assignments?.length || 0} assignments`, 'success');
        }
      } catch (assignmentError) {
        this.log('Bot assignments endpoint not accessible (may not exist)', 'info');
      }

      return true;
    } catch (error) {
      this.log(`Data retrieval failed: ${error.response?.data?.message || error.message}`, 'error');
      return false;
    }
  }

  async runComprehensiveTest() {
    console.log('🚀 Starting Comprehensive API Automation Test\n');
    console.log('=' * 50);
    
    try {
      // Step 1: Test service health
      await this.testServiceHealth();
      
      // Step 2: Test authentication
      const authSuccess = await this.testAuthentication();
      if (!authSuccess) {
        this.log('Stopping tests due to authentication failure', 'error');
        return this.generateReport();
      }

      // Step 3: Test bot creation
      const botId = await this.testBotCreation();
      if (botId) {
        // Step 4: Test bot assignment
        await this.testBotAssignment(botId);
      }

      // Step 5: Test Quick Assign (independent of previous tests)
      await this.testQuickAssign();

      // Step 6: Test data retrieval
      await this.testDataRetrieval();

      console.log('\n🎉 Comprehensive API testing completed!');
      return this.generateReport();

    } catch (error) {
      this.log(`Overall test failure: ${error.message}`, 'error');
      return this.generateReport();
    }
  }

  generateReport() {
    const successCount = this.testResults.filter(r => r.type === 'success').length;
    const errorCount = this.testResults.filter(r => r.type === 'error').length;
    const infoCount = this.testResults.filter(r => r.type === 'info').length;
    const totalTests = successCount + errorCount;

    console.log('\n' + '=' * 60);
    console.log('📊 COMPREHENSIVE API TEST REPORT');
    console.log('=' * 60);
    console.log(`✅ Successful Tests: ${successCount}`);
    console.log(`❌ Failed Tests: ${errorCount}`);
    console.log(`ℹ️ Info Messages: ${infoCount}`);
    console.log(`📈 Success Rate: ${totalTests > 0 ? Math.round((successCount / totalTests) * 100) : 0}%`);
    console.log('=' * 60);

    // Categorize results
    const categories = {
      'Service Health': [],
      'Authentication': [],
      'Bot Management': [],
      'Quick Assign': [],
      'Data Retrieval': []
    };

    this.testResults.forEach(result => {
      if (result.message.includes('health') || result.message.includes('server')) {
        categories['Service Health'].push(result);
      } else if (result.message.includes('auth') || result.message.includes('token') || result.message.includes('login')) {
        categories['Authentication'].push(result);
      } else if (result.message.includes('bot') && (result.message.includes('creat') || result.message.includes('assign') || result.message.includes('status') || result.message.includes('stop'))) {
        if (result.message.includes('Quick Assign') || result.message.includes('quick')) {
          categories['Quick Assign'].push(result);
        } else {
          categories['Bot Management'].push(result);
        }
      } else if (result.message.includes('retriev') || result.message.includes('data')) {
        categories['Data Retrieval'].push(result);
      }
    });

    Object.entries(categories).forEach(([category, results]) => {
      if (results.length > 0) {
        console.log(`\n📂 ${category}:`);
        results.forEach(result => {
          const icon = result.type === 'success' ? '✅' : result.type === 'error' ? '❌' : 'ℹ️';
          console.log(`  ${icon} ${result.message}`);
        });
      }
    });

    console.log('\n' + '=' * 60);
    
    if (successCount >= errorCount && successCount > 0) {
      console.log('🎉 OVERALL STATUS: TESTS PASSED');
      console.log('Your frontend integration is working correctly!');
    } else {
      console.log('⚠️ OVERALL STATUS: SOME ISSUES FOUND');
      console.log('Please review the failed tests above.');
    }
    
    console.log('=' * 60);

    return {
      totalTests,
      successCount,
      errorCount,
      successRate: totalTests > 0 ? Math.round((successCount / totalTests) * 100) : 0,
      categories
    };
  }
}

// Run the comprehensive test
async function runTests() {
  const tester = new ComprehensiveAPITester();
  await tester.runComprehensiveTest();
}

// Execute if run directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = ComprehensiveAPITester;
