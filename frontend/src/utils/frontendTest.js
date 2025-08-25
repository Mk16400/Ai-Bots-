import { apiService } from '../services/apiService';
import { testLogin, debugAuth, clearAuth } from './authDebugger';

class FrontendTester {
  constructor() {
    this.testResults = [];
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

  async runComprehensiveTest() {
    this.log('🚀 Starting comprehensive frontend test...', 'info');
    
    try {
      // Step 1: Clear existing auth and debug
      this.log('Step 1: Clearing existing authentication', 'info');
      clearAuth();
      debugAuth();

      // Step 2: Login
      this.log('Step 2: Testing authentication', 'info');
      const loginResult = await testLogin();
      if (!loginResult) {
        throw new Error('Authentication failed');
      }
      this.log('Authentication successful', 'success');

      // Step 3: Test bot creation via regular API
      this.log('Step 3: Testing regular bot creation', 'info');
      const botData = {
        name: 'Test Bot via Regular API',
        script: 'Hello! This is a test bot created via regular API.',
        voice: 'en-US-Standard-A',
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi'],
            response: 'Hello there!',
            action: 'continue'
          }
        ]
      };

      const createBotResult = await apiService.createBot(botData);
      if (createBotResult.data.success) {
        this.log(`Regular bot creation successful: ${createBotResult.data.bot.id}`, 'success');
      } else {
        throw new Error('Regular bot creation failed');
      }

      // Step 4: Test bot assignment via regular API
      this.log('Step 4: Testing regular bot assignment', 'info');
      const assignmentData = {
        botId: createBotResult.data.bot.id,
        agentId: '8027',
        campaign: '001'
      };

      try {
        const assignResult = await apiService.assignBotToAgent(assignmentData);
        if (assignResult.data.success) {
          this.log('Regular bot assignment successful', 'success');
        } else {
          throw new Error('Regular bot assignment failed');
        }
      } catch (error) {
        this.log(`Regular bot assignment error: ${error.message}`, 'error');
      }

      // Step 5: Test Quick Assign API
      this.log('Step 5: Testing Quick Assign API', 'info');
      const quickAssignData = {
        agentId: '8028',
        campaign: '001',
        botConfig: {
          name: 'Quick Assign Test Bot',
          script: 'Hello! This is a test bot created via Quick Assign API.'
        }
      };

      try {
        const quickAssignResult = await apiService.createAndAssignBot(quickAssignData);
        if (quickAssignResult.data.success) {
          this.log(`Quick Assign successful: Bot ${quickAssignResult.data.botId} assigned to agent ${quickAssignResult.data.agentId}`, 'success');
          
          // Test bot status
          this.log('Step 5a: Testing bot status', 'info');
          const statusResult = await apiService.getBotStatus(quickAssignResult.data.botId);
          if (statusResult.data.success) {
            this.log(`Bot status retrieved: ${statusResult.data.status}, Active: ${statusResult.data.autoDialingActive}`, 'success');
          }
          
          // Test bot stop
          this.log('Step 5b: Testing bot stop', 'info');
          const stopResult = await apiService.stopBotDialing(quickAssignResult.data.botId);
          if (stopResult.data.success) {
            this.log('Bot stopped successfully', 'success');
          }
        } else {
          throw new Error(`Quick Assign failed: ${quickAssignResult.data.error}`);
        }
      } catch (error) {
        this.log(`Quick Assign error: ${error.message}`, 'error');
        if (error.response) {
          this.log(`Response status: ${error.response.status}`, 'error');
          this.log(`Response data: ${JSON.stringify(error.response.data)}`, 'error');
        }
      }

      // Step 6: Test bot assignments retrieval
      this.log('Step 6: Testing bot assignments retrieval', 'info');
      try {
        const assignmentsResult = await apiService.getBotAssignments();
        this.log(`Retrieved ${assignmentsResult.data.assignments?.length || 0} assignments`, 'success');
      } catch (error) {
        this.log(`Bot assignments retrieval error: ${error.message}`, 'error');
      }

      // Step 7: Test agents retrieval
      this.log('Step 7: Testing agents retrieval', 'info');
      try {
        const agentsResult = await apiService.getAvailableAgents();
        this.log(`Retrieved ${agentsResult.data.agents?.length || 0} agents`, 'success');
      } catch (error) {
        this.log(`Agents retrieval error: ${error.message}`, 'error');
      }

      // Step 8: Test campaigns retrieval
      this.log('Step 8: Testing campaigns retrieval', 'info');
      try {
        const campaignsResult = await apiService.getAvailableCampaigns();
        this.log(`Retrieved ${campaignsResult.data.campaigns?.length || 0} campaigns`, 'success');
      } catch (error) {
        this.log(`Campaigns retrieval error: ${error.message}`, 'error');
      }

      this.log('🎉 Comprehensive test completed!', 'success');
      return this.generateReport();

    } catch (error) {
      this.log(`Test failed: ${error.message}`, 'error');
      return this.generateReport();
    }
  }

  generateReport() {
    const successCount = this.testResults.filter(r => r.type === 'success').length;
    const errorCount = this.testResults.filter(r => r.type === 'error').length;
    const totalCount = this.testResults.length;

    const report = {
      summary: {
        total: totalCount,
        success: successCount,
        errors: errorCount,
        successRate: Math.round((successCount / totalCount) * 100)
      },
      results: this.testResults
    };

    console.log('\n=== TEST REPORT ===');
    console.log(`Total tests: ${totalCount}`);
    console.log(`Successful: ${successCount}`);
    console.log(`Errors: ${errorCount}`);
    console.log(`Success rate: ${report.summary.successRate}%`);
    console.log('==================\n');

    return report;
  }
}

// Export for use in console
window.frontendTester = new FrontendTester();
window.runFrontendTest = () => window.frontendTester.runComprehensiveTest();

export default FrontendTester;
