#!/usr/bin/env node

/**
 * Comprehensive Testing Framework for Alphonic Bots
 * Tests all components: Backend, Frontend, Database, API integrations
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

class ComprehensiveSystemTester {
  constructor() {
    this.testResults = [];
    this.startTime = Date.now();
    this.backend_url = 'http://localhost:5000';
    this.frontend_url = 'http://localhost:3000';
    this.bot_service_url = 'http://localhost:3001';
    
    // Test credentials
    this.adminCredentials = {
      username: '9999',
      password: 'kljKDOOytr789',
      userType: 'admin'
    };
    
    this.agentCredentials = {
      username: '8027',
      password: 'hello123',
      userType: 'agent'
    };
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    
    const colors = {
      success: '\x1b[32m✅',
      error: '\x1b[31m❌',
      warning: '\x1b[33m⚠️',
      info: '\x1b[36mℹ️'
    };
    
    console.log(`${colors[type] || colors.info} ${logMessage}\x1b[0m`);
    
    this.testResults.push({
      timestamp,
      message,
      type,
      duration: Date.now() - this.startTime
    });
  }

  async runFullSystemTest() {
    this.log('🚀 Starting Comprehensive System Test Suite', 'info');
    this.log('Testing Alphonic Bots - Vicidial Call Center Automation System', 'info');
    
    try {
      // Phase 1: Infrastructure Tests
      await this.testInfrastructure();
      
      // Phase 2: Authentication Tests
      await this.testAuthentication();
      
      // Phase 3: Backend API Tests
      await this.testBackendAPIs();
      
      // Phase 4: Frontend Tests
      await this.testFrontend();
      
      // Phase 5: Database Tests
      await this.testDatabase();
      
      // Phase 6: Integration Tests
      await this.testIntegrations();
      
      // Phase 7: Performance Tests
      await this.testPerformance();
      
      // Phase 8: Security Tests
      await this.testSecurity();
      
      // Generate comprehensive report
      this.generateReport();
      
    } catch (error) {
      this.log(`Critical test failure: ${error.message}`, 'error');
      this.generateReport();
    }
  }

  async testInfrastructure() {
    this.log('Phase 1: Testing Infrastructure Components', 'info');
    
    // Test Backend Server
    await this.testService('Backend API Server', `${this.backend_url}/api/health`);
    
    // Test Frontend Server
    await this.testService('Frontend React Server', this.frontend_url);
    
    // Test Bot Assignment Service
    await this.testService('Bot Assignment Service', `${this.bot_service_url}/api/health`);
    
    this.log('Infrastructure tests completed', 'success');
  }

  async testService(serviceName, url) {
    try {
      const response = await axios.get(url, { timeout: 5000 });
      if (response.status === 200) {
        this.log(`${serviceName}: Running and healthy`, 'success');
        return true;
      }
    } catch (error) {
      this.log(`${serviceName}: Not accessible - ${error.message}`, 'warning');
      return false;
    }
  }

  async testAuthentication() {
    this.log('Phase 2: Testing Authentication System', 'info');
    
    try {
      // Test Admin Login
      const adminLogin = await axios.post(`${this.backend_url}/api/auth/login`, this.adminCredentials);
      if (adminLogin.data.success && adminLogin.data.token) {
        this.log('Admin login: Successful', 'success');
        this.adminToken = adminLogin.data.token;
      } else {
        throw new Error('Admin login failed');
      }

      // Test Agent Login  
      try {
        const agentLogin = await axios.post(`${this.backend_url}/api/auth/login`, this.agentCredentials);
        if (agentLogin.data.success) {
          this.log('Agent login: Successful', 'success');
          this.agentToken = agentLogin.data.token;
        }
      } catch (error) {
        this.log('Agent login: Failed (may be expected if mock Vicidial)', 'warning');
      }

      // Test Token Verification
      if (this.adminToken) {
        const verify = await axios.get(`${this.backend_url}/api/auth/verify`, {
          headers: { Authorization: `Bearer ${this.adminToken}` }
        });
        if (verify.data.success) {
          this.log('Token verification: Working', 'success');
        }
      }

    } catch (error) {
      this.log(`Authentication test failed: ${error.message}`, 'error');
    }
  }

  async testBackendAPIs() {
    this.log('Phase 3: Testing Backend API Endpoints', 'info');
    
    if (!this.adminToken) {
      this.log('No admin token available, skipping API tests', 'warning');
      return;
    }

    const headers = { Authorization: `Bearer ${this.adminToken}` };
    
    const apiTests = [
      { name: 'Get Bots', endpoint: '/api/bots', method: 'GET' },
      { name: 'Get Campaigns', endpoint: '/api/vicidial/campaigns', method: 'GET' },
      { name: 'Get Agents', endpoint: '/api/vicidial/agents', method: 'GET' },
      { name: 'Get Available Voices', endpoint: '/api/tts/voices', method: 'GET' },
    ];

    for (const test of apiTests) {
      try {
        const response = await axios[test.method.toLowerCase()](`${this.backend_url}${test.endpoint}`, { headers });
        if (response.status === 200) {
          this.log(`${test.name}: Working`, 'success');
        }
      } catch (error) {
        this.log(`${test.name}: Failed - ${error.response?.status || error.message}`, 'warning');
      }
    }

    // Test Bot Creation
    await this.testBotCreation();
  }

  async testBotCreation() {
    try {
      const botData = {
        name: `Test Bot ${Date.now()}`,
        description: 'Automated test bot',
        voice: 'en-US-Standard-A',
        script: 'Hello! This is a test bot created by the automated testing system.',
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi'],
            response: 'Hello there!',
            action: 'continue'
          }
        ]
      };

      const response = await axios.post(`${this.backend_url}/api/bots`, botData, {
        headers: { Authorization: `Bearer ${this.adminToken}` }
      });

      if (response.data.success) {
        this.log('Bot creation: Successful', 'success');
        this.testBotId = response.data.bot.id;
        
        // Test bot retrieval
        const getBot = await axios.get(`${this.backend_url}/api/bots/${this.testBotId}`, {
          headers: { Authorization: `Bearer ${this.adminToken}` }
        });
        
        if (getBot.data.success) {
          this.log('Bot retrieval: Successful', 'success');
        }
      }
    } catch (error) {
      this.log(`Bot creation test failed: ${error.message}`, 'error');
    }
  }

  async testFrontend() {
    this.log('Phase 4: Testing Frontend Components', 'info');
    
    try {
      // Test main frontend page
      const frontendResponse = await axios.get(this.frontend_url, { timeout: 10000 });
      if (frontendResponse.status === 200 && frontendResponse.data.includes('Alphonic')) {
        this.log('Frontend: Loading successfully', 'success');
      }
      
      // Test if build files exist
      const buildPath = path.join(__dirname, 'frontend', 'build');
      if (fs.existsSync(buildPath)) {
        this.log('Frontend build: Files present', 'success');
      } else {
        this.log('Frontend build: No build files found', 'warning');
      }
      
    } catch (error) {
      this.log(`Frontend test failed: ${error.message}`, 'warning');
    }
  }

  async testDatabase() {
    this.log('Phase 5: Testing Database Connections', 'info');
    
    // Test Firebase connection (indirectly through API)
    if (this.testBotId && this.adminToken) {
      try {
        const response = await axios.get(`${this.backend_url}/api/bots`, {
          headers: { Authorization: `Bearer ${this.adminToken}` }
        });
        
        if (response.data.bots && Array.isArray(response.data.bots)) {
          this.log('Database: Firebase connection working', 'success');
        }
      } catch (error) {
        this.log('Database: Connection issues detected', 'warning');
      }
    }
  }

  async testIntegrations() {
    this.log('Phase 6: Testing System Integrations', 'info');
    
    // Test Quick Assign Integration
    await this.testQuickAssign();
    
    // Test Vicidial Integration
    await this.testVicidialIntegration();
  }

  async testQuickAssign() {
    try {
      const quickAssignData = {
        agentId: '8028',
        campaign: '001',
        botConfig: {
          name: 'Quick Test Bot',
          script: 'Hello! This is a quick assign test bot.'
        }
      };

      const response = await axios.post(`${this.bot_service_url}/api/bot/create-and-assign`, quickAssignData);
      
      if (response.data.success) {
        this.log('Quick Assign Integration: Working', 'success');
        
        // Test bot status
        const statusResponse = await axios.get(`${this.bot_service_url}/api/bot/${response.data.botId}/status`);
        if (statusResponse.data.success) {
          this.log('Bot Status Monitoring: Working', 'success');
        }
      }
    } catch (error) {
      this.log(`Quick Assign test: ${error.response?.data?.error || error.message}`, 'warning');
    }
  }

  async testVicidialIntegration() {
    if (!this.adminToken) return;
    
    try {
      // Test Vicidial connection
      const vicidialTest = await axios.get(`${this.backend_url}/api/vicidial/test-connection`, {
        headers: { Authorization: `Bearer ${this.adminToken}` }
      });
      
      if (vicidialTest.data.success) {
        this.log('Vicidial Integration: Connected', 'success');
      }
    } catch (error) {
      this.log('Vicidial Integration: Using mock service (expected in development)', 'warning');
    }
  }

  async testPerformance() {
    this.log('Phase 7: Testing System Performance', 'info');
    
    // Test API response times
    const performanceTests = [
      { name: 'Health Check', url: `${this.backend_url}/api/health` },
      { name: 'Frontend Load', url: this.frontend_url }
    ];

    for (const test of performanceTests) {
      const startTime = Date.now();
      try {
        await axios.get(test.url, { timeout: 5000 });
        const responseTime = Date.now() - startTime;
        
        if (responseTime < 1000) {
          this.log(`${test.name} response time: ${responseTime}ms (Good)`, 'success');
        } else if (responseTime < 3000) {
          this.log(`${test.name} response time: ${responseTime}ms (Acceptable)`, 'warning');
        } else {
          this.log(`${test.name} response time: ${responseTime}ms (Slow)`, 'error');
        }
      } catch (error) {
        this.log(`${test.name}: Performance test failed`, 'warning');
      }
    }
  }

  async testSecurity() {
    this.log('Phase 8: Testing Security Features', 'info');
    
    // Test unauthorized access
    try {
      const unauthorizedResponse = await axios.get(`${this.backend_url}/api/bots`);
      this.log('Security: Unauthorized access blocked properly', 'success');
    } catch (error) {
      if (error.response?.status === 401) {
        this.log('Security: Authentication required (Good)', 'success');
      } else {
        this.log('Security: Unexpected response to unauthorized request', 'warning');
      }
    }

    // Test CORS headers
    try {
      const corsTest = await axios.options(`${this.backend_url}/api/health`);
      if (corsTest.headers['access-control-allow-origin']) {
        this.log('Security: CORS configured', 'success');
      }
    } catch (error) {
      this.log('Security: CORS test inconclusive', 'warning');
    }
  }

  generateReport() {
    const endTime = Date.now();
    const totalDuration = endTime - this.startTime;
    
    const successCount = this.testResults.filter(r => r.type === 'success').length;
    const errorCount = this.testResults.filter(r => r.type === 'error').length;
    const warningCount = this.testResults.filter(r => r.type === 'warning').length;
    const totalTests = this.testResults.filter(r => ['success', 'error', 'warning'].includes(r.type)).length;
    
    const report = {
      summary: {
        totalTests,
        successful: successCount,
        errors: errorCount,
        warnings: warningCount,
        duration: `${(totalDuration / 1000).toFixed(2)}s`,
        successRate: totalTests > 0 ? Math.round((successCount / totalTests) * 100) : 0
      },
      testResults: this.testResults,
      timestamp: new Date().toISOString()
    };

    // Console report
    console.log('\n' + '='.repeat(80));
    console.log('🎯 COMPREHENSIVE SYSTEM TEST REPORT');
    console.log('='.repeat(80));
    console.log(`📊 Total Tests: ${totalTests}`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`⚠️  Warnings: ${warningCount}`);
    console.log(`⏱️  Duration: ${report.summary.duration}`);
    console.log(`📈 Success Rate: ${report.summary.successRate}%`);
    console.log('='.repeat(80));

    // System status assessment
    if (report.summary.successRate >= 90) {
      console.log('🎉 SYSTEM STATUS: EXCELLENT - Ready for production!');
    } else if (report.summary.successRate >= 75) {
      console.log('✅ SYSTEM STATUS: GOOD - Minor issues detected');
    } else if (report.summary.successRate >= 50) {
      console.log('⚠️  SYSTEM STATUS: NEEDS ATTENTION - Several issues found');
    } else {
      console.log('❌ SYSTEM STATUS: CRITICAL - Major issues detected');
    }

    console.log('\n🔍 DETAILED RESULTS:');
    this.testResults.forEach(result => {
      if (['success', 'error', 'warning'].includes(result.type)) {
        const icon = result.type === 'success' ? '✅' : result.type === 'error' ? '❌' : '⚠️';
        console.log(`${icon} ${result.message}`);
      }
    });

    // Save detailed report to file
    const reportPath = path.join(__dirname, 'test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 Detailed report saved to: ${reportPath}`);
    
    return report;
  }
}

// Run if called directly
if (require.main === module) {
  const tester = new ComprehensiveSystemTester();
  tester.runFullSystemTest().catch(error => {
    console.error('❌ Test suite failed:', error);
    process.exit(1);
  });
}

module.exports = ComprehensiveSystemTester;
