#!/usr/bin/env node

/**
 * Test Script for Vicidial 3-Way Conference Transfer
 * 
 * This script tests the transferCallConference method in vicidialService.js
 * It creates a real or mock agent session and tests the conference transfer functionality
 */

const VicidialService = require('./services/vicidialService');
const logger = require('./utils/logger');

// Test configuration
const TEST_CONFIG = {
  // Agent credentials (using environment variables or defaults)
  agentId: process.env.VICIDIAL_AGENT_USER || '8027',
  agentPassword: process.env.VICIDIAL_AGENT_PASSWORD || 'hello123',
  campaignId: process.env.VICIDIAL_DEFAULT_CAMPAIGN || '001',
  
  // Test transfer number (should be a valid number or test extension)
  transferNumber: process.env.TEST_TRANSFER_NUMBER || '1234567890',
  
  // Test timeout settings
  loginTimeout: 30000,
  transferTimeout: 45000,
  
  // Debug settings
  saveDebugFiles: true,
  verbose: true
};

class VicidialConferenceTransferTest {
  constructor() {
    this.sessionId = null;
    this.vicidialService = VicidialService;
  }

  async runTests() {
    logger.info('========== VICIDIAL 3-WAY CONFERENCE TRANSFER TEST ==========');
    logger.info('Test Configuration:', TEST_CONFIG);
    
    try {
      // Test 1: Agent Login
      await this.testAgentLogin();
      
      // Test 2: Check Agent Status
      await this.testGetAgentStatus();
      
      // Test 3: Set Agent to Ready Status
      await this.testSetAgentReady();
      
      // Test 4: Conference Transfer (Main Test)
      await this.testConferenceTransfer();
      
      // Test 5: Verify Final Status
      await this.testFinalStatus();
      
      logger.info('========== ALL TESTS COMPLETED ==========');
      
    } catch (error) {
      logger.error('========== TESTS FAILED ==========');
      logger.error('Error:', error.message);
      logger.error('Stack:', error.stack);
    } finally {
      await this.cleanup();
    }
  }

  async testAgentLogin() {
    logger.info('\n--- Test 1: Agent Login ---');
    
    try {
      // Generate unique session ID
      this.sessionId = `test_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      logger.info(`Generated session ID: ${this.sessionId}`);
      
      // Attempt agent login
      const loginResult = await this.vicidialService.loginAgent(
        this.sessionId,
        TEST_CONFIG.agentId,
        TEST_CONFIG.agentPassword,
        TEST_CONFIG.campaignId
      );
      
      if (loginResult.success) {
        logger.info('✅ Agent login successful');
        logger.info('Login details:', {
          sessionId: loginResult.sessionId,
          agentId: loginResult.agentId,
          campaignId: loginResult.campaignId,
          userType: loginResult.userType,
          vicidialSessionId: loginResult.vicidialSessionId
        });
        
        if (loginResult.warning) {
          logger.warn('Login warning:', loginResult.warning);
        }
        
        return loginResult;
      } else {
        throw new Error('Agent login failed');
      }
    } catch (error) {
      logger.error('❌ Agent login failed:', error.message);
      throw error;
    }
  }

  async testGetAgentStatus() {
    logger.info('\n--- Test 2: Get Agent Status ---');
    
    try {
      const agentStatus = await this.vicidialService.getAgentStatus(this.sessionId);
      
      logger.info('✅ Agent status retrieved');
      logger.info('Status details:', {
        status: agentStatus.status,
        pageUrl: agentStatus.pageUrl,
        pageTitle: agentStatus.pageTitle
      });
      
      return agentStatus;
    } catch (error) {
      logger.error('❌ Failed to get agent status:', error.message);
      throw error;
    }
  }

  async testSetAgentReady() {
    logger.info('\n--- Test 3: Set Agent to Ready Status ---');
    
    try {
      const statusResult = await this.vicidialService.setAgentStatus(this.sessionId, 'READY');
      
      if (statusResult.success) {
        logger.info('✅ Agent status set to READY');
        logger.info('Status change details:', {
          status: statusResult.status,
          message: statusResult.message,
          sessionId: statusResult.sessionId
        });
        
        // Wait a moment for status to take effect
        await this.sleep(3000);
        
        return statusResult;
      } else {
        throw new Error('Failed to set agent status to READY');
      }
    } catch (error) {
      logger.error('❌ Failed to set agent to READY status:', error.message);
      // This is not critical for the transfer test, so we'll continue
      logger.warn('Continuing with transfer test despite status setting failure');
    }
  }

  async testConferenceTransfer() {
    logger.info('\n--- Test 4: Conference Transfer (Main Test) ---');
    logger.info(`Attempting to transfer call to: ${TEST_CONFIG.transferNumber}`);
    
    try {
      // Validate transfer number
      if (!TEST_CONFIG.transferNumber || TEST_CONFIG.transferNumber === '1234567890') {
        logger.warn('⚠️  Using default test transfer number. Set TEST_TRANSFER_NUMBER environment variable for realistic testing.');
      }
      
      // Attempt conference transfer
      const transferResult = await this.vicidialService.transferCallConference(
        this.sessionId,
        TEST_CONFIG.transferNumber
      );
      
      if (transferResult.success) {
        logger.info('✅ Conference transfer completed successfully');
        logger.info('Transfer details:', {
          success: transferResult.success,
          message: transferResult.message,
          transferNumber: transferResult.transferNumber,
          transferType: transferResult.transferType,
          sessionId: transferResult.sessionId
        });
        
        return transferResult;
      } else {
        throw new Error('Conference transfer failed');
      }
    } catch (error) {
      logger.error('❌ Conference transfer failed:', error.message);
      
      // Log additional debugging information
      if (error.message.includes('Invalid transfer number format')) {
        logger.error('Transfer number format issue. Check TEST_TRANSFER_NUMBER format');
      } else if (error.message.includes('Agent page not available')) {
        logger.error('Agent session page is not available. Check agent login status');
      } else if (error.message.includes('Conference call did not connect')) {
        logger.error('Conference call failed to connect. This could be due to:');
        logger.error('1. Invalid transfer number');
        logger.error('2. Network connectivity issues');
        logger.error('3. Vicidial system configuration');
        logger.error('4. No active call to transfer');
      }
      
      throw error;
    }
  }

  async testFinalStatus() {
    logger.info('\n--- Test 5: Verify Final Status ---');
    
    try {
      const finalStatus = await this.vicidialService.getAgentStatus(this.sessionId);
      
      logger.info('✅ Final agent status retrieved');
      logger.info('Final status details:', {
        status: finalStatus.status,
        pageUrl: finalStatus.pageUrl,
        pageTitle: finalStatus.pageTitle
      });
      
      return finalStatus;
    } catch (error) {
      logger.error('❌ Failed to get final agent status:', error.message);
      // This is not critical, so we'll continue
    }
  }

  async cleanup() {
    logger.info('\n--- Cleanup ---');
    
    try {
      if (this.sessionId) {
        // Get session info before cleanup
        const sessionInfo = this.vicidialService.getSessionInfo(this.sessionId);
        if (sessionInfo) {
          logger.info('Session info before cleanup:', sessionInfo);
        }
        
        // Close the browser session
        await this.vicidialService.closeBrowser(this.sessionId);
        logger.info('✅ Browser session closed');
      }
      
      // General cleanup
      await this.vicidialService.cleanup();
      logger.info('✅ VicidialService cleanup completed');
      
    } catch (error) {
      logger.error('❌ Cleanup error:', error.message);
    }
  }

  // Utility method for delays
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Helper function to validate environment setup
function validateEnvironment() {
  logger.info('\n--- Environment Validation ---');
  
  const requiredEnvVars = {
    'VICIDIAL_ADMIN_USER': process.env.VICIDIAL_ADMIN_USER || 'Not Set',
    'VICIDIAL_ADMIN_PASSWORD': process.env.VICIDIAL_ADMIN_PASSWORD ? '***SET***' : 'Not Set',
    'VICIDIAL_AGENT_USER': process.env.VICIDIAL_AGENT_USER || 'Not Set',
    'VICIDIAL_AGENT_PASSWORD': process.env.VICIDIAL_AGENT_PASSWORD ? '***SET***' : 'Not Set',
    'VICIDIAL_AGENT_URL': process.env.VICIDIAL_AGENT_URL || 'Not Set',
    'VICIDIAL_DEFAULT_CAMPAIGN': process.env.VICIDIAL_DEFAULT_CAMPAIGN || 'Not Set'
  };
  
  logger.info('Environment Variables:');
  Object.entries(requiredEnvVars).forEach(([key, value]) => {
    logger.info(`  ${key}: ${value}`);
  });
  
  // Warn about missing critical variables
  if (!process.env.VICIDIAL_ADMIN_PASSWORD) {
    logger.warn('⚠️  VICIDIAL_ADMIN_PASSWORD not set - API calls may fail');
  }
  
  if (!process.env.VICIDIAL_AGENT_PASSWORD) {
    logger.warn('⚠️  VICIDIAL_AGENT_PASSWORD not set - using default');
  }
}

// Main execution
async function main() {
  try {
    // Validate environment
    validateEnvironment();
    
    // Create and run test
    const test = new VicidialConferenceTransferTest();
    await test.runTests();
    
  } catch (error) {
    logger.error('Test execution failed:', error);
    process.exit(1);
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  logger.info('\nReceived SIGINT, cleaning up...');
  try {
    await VicidialService.cleanup();
  } catch (error) {
    logger.error('Cleanup error:', error);
  }
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Run the main function if this script is executed directly
if (require.main === module) {
  main();
}

module.exports = VicidialConferenceTransferTest;
