const axios = require('axios');
const puppeteer = require('puppeteer');
require('dotenv').config();

class ComprehensiveTestSuite {
  constructor() {
    this.results = {
      backend: { passed: 0, failed: 0, tests: [] },
      frontend: { passed: 0, failed: 0, tests: [] }
    };
    this.authToken = null;
    this.browser = null;
    this.page = null;
  }

  log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const colors = {
      info: '\x1b[36m',
      success: '\x1b[32m',
      error: '\x1b[31m',
      warning: '\x1b[33m',
      reset: '\x1b[0m'
    };
    console.log(`${colors[type]}[${timestamp}] ${message}${colors.reset}`);
  }

  async testBackend() {
    this.log('🔧 BACKEND TESTING STARTED', 'info');
    console.log('='.repeat(50));

    // Test 1: Health Check
    await this.testHealthCheck();

    // Test 2: Authentication
    await this.testAuthentication();

    // Test 3: Protected Endpoints
    await this.testProtectedEndpoints();

    // Test 4: Bot Management
    await this.testBotManagement();

    // Test 5: Vicidial Integration
    await this.testVicidialIntegration();

    this.log(`Backend Tests Completed: ${this.results.backend.passed} passed, ${this.results.backend.failed} failed`, 'info');
  }

  async testHealthCheck() {
    try {
      const response = await axios.get('http://localhost:5000/health');
      if (response.data.status === 'OK') {
        this.recordTest('backend', 'Health Check', true, 'Server is healthy');
      } else {
        this.recordTest('backend', 'Health Check', false, 'Server status not OK');
      }
    } catch (error) {
      this.recordTest('backend', 'Health Check', false, error.message);
    }
  }

  async testAuthentication() {
    try {
      // Test valid login
      const response = await axios.post('http://localhost:5000/api/auth/login', {
        username: process.env.VICIDIAL_ADMIN_USER || '9999',
        password: process.env.VICIDIAL_ADMIN_PASSWORD || 'kljKDOOytr789',
        userType: 'admin'
      });

      if (response.data.token && response.data.user) {
        this.authToken = response.data.token;
        this.recordTest('backend', 'Admin Login', true, `User: ${response.data.user.username}`);
      } else {
        this.recordTest('backend', 'Admin Login', false, 'No token or user returned');
      }

      // Test token verification
      if (this.authToken) {
        const verifyResponse = await axios.get('http://localhost:5000/api/auth/verify', {
          headers: { 'Authorization': `Bearer ${this.authToken}` }
        });
        
        if (verifyResponse.data.user) {
          this.recordTest('backend', 'Token Verification', true, 'Token valid');
        } else {
          this.recordTest('backend', 'Token Verification', false, 'Token invalid');
        }
      }

      // Test invalid login
      try {
        await axios.post('http://localhost:5000/api/auth/login', {
          username: 'invalid',
          password: 'invalid',
          userType: 'admin'
        });
        this.recordTest('backend', 'Invalid Login Rejection', false, 'Invalid credentials accepted');
      } catch (error) {
        if (error.response?.status === 401) {
          this.recordTest('backend', 'Invalid Login Rejection', true, 'Invalid credentials properly rejected');
        } else {
          this.recordTest('backend', 'Invalid Login Rejection', false, error.message);
        }
      }

    } catch (error) {
      this.recordTest('backend', 'Authentication', false, error.response?.data?.message || error.message);
    }
  }

  async testProtectedEndpoints() {
    if (!this.authToken) {
      this.recordTest('backend', 'Protected Endpoints', false, 'No auth token available');
      return;
    }

    const endpoints = [
      { path: '/api/bots', method: 'GET', name: 'Get Bots' },
      { path: '/api/campaigns', method: 'GET', name: 'Get Campaigns' },
      { path: '/api/agents', method: 'GET', name: 'Get Agents' },
      { path: '/api/vicidial/campaigns', method: 'GET', name: 'Get Vicidial Campaigns' },
      { path: '/api/vicidial/agents', method: 'GET', name: 'Get Vicidial Agents' }
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await axios[endpoint.method.toLowerCase()](`http://localhost:5000${endpoint.path}`, {
          headers: { 'Authorization': `Bearer ${this.authToken}` }
        });
        
        if (response.status === 200) {
          this.recordTest('backend', endpoint.name, true, `Data returned: ${Array.isArray(response.data) ? response.data.length : 'object'}`);
        } else {
          this.recordTest('backend', endpoint.name, false, `Status: ${response.status}`);
        }
      } catch (error) {
        this.recordTest('backend', endpoint.name, false, error.response?.data?.message || error.message);
      }
    }
  }

  async testBotManagement() {
    if (!this.authToken) {
      this.recordTest('backend', 'Bot Management', false, 'No auth token available');
      return;
    }

    try {
      // Create a bot
      const createResponse = await axios.post('http://localhost:5000/api/bots', {
        name: 'Test Bot Automated',
        description: 'Bot created by automated test',
        script: 'Hello, this is a test bot',
        voice: 'en-US-Standard-A',
        intents: [
          { name: 'greeting', phrases: ['hello', 'hi'], response: 'Hello there!' }
        ]
      }, {
        headers: { 'Authorization': `Bearer ${this.authToken}` }
      });

      if (createResponse.data.id) {
        const botId = createResponse.data.id;
        this.recordTest('backend', 'Bot Creation', true, `Bot ID: ${botId}`);

        // Get the created bot
        const getResponse = await axios.get(`http://localhost:5000/api/bots/${botId}`, {
          headers: { 'Authorization': `Bearer ${this.authToken}` }
        });

        if (getResponse.data.name === 'Test Bot Automated') {
          this.recordTest('backend', 'Bot Retrieval', true, 'Bot retrieved successfully');
        } else {
          this.recordTest('backend', 'Bot Retrieval', false, 'Bot data mismatch');
        }

        // Update the bot
        const updateResponse = await axios.put(`http://localhost:5000/api/bots/${botId}`, {
          name: 'Updated Test Bot',
          description: 'Updated by automated test'
        }, {
          headers: { 'Authorization': `Bearer ${this.authToken}` }
        });

        if (updateResponse.status === 200) {
          this.recordTest('backend', 'Bot Update', true, 'Bot updated successfully');
        } else {
          this.recordTest('backend', 'Bot Update', false, 'Update failed');
        }

        // Test bot start
        try {
          const startResponse = await axios.post(`http://localhost:5000/api/bots/${botId}/start`, {}, {
            headers: { 'Authorization': `Bearer ${this.authToken}` }
          });
          
          if (startResponse.status === 200) {
            this.recordTest('backend', 'Bot Start', true, 'Bot started successfully');
          } else {
            this.recordTest('backend', 'Bot Start', false, 'Start failed');
          }
        } catch (error) {
          this.recordTest('backend', 'Bot Start', false, error.response?.data?.message || error.message);
        }

        // Test bot stop
        try {
          const stopResponse = await axios.post(`http://localhost:5000/api/bots/${botId}/stop`, {}, {
            headers: { 'Authorization': `Bearer ${this.authToken}` }
          });
          
          if (stopResponse.status === 200) {
            this.recordTest('backend', 'Bot Stop', true, 'Bot stopped successfully');
          } else {
            this.recordTest('backend', 'Bot Stop', false, 'Stop failed');
          }
        } catch (error) {
          this.recordTest('backend', 'Bot Stop', false, error.response?.data?.message || error.message);
        }

      } else {
        this.recordTest('backend', 'Bot Creation', false, 'No bot ID returned');
      }

    } catch (error) {
      this.recordTest('backend', 'Bot Management', false, error.response?.data?.message || error.message);
    }
  }

  async testVicidialIntegration() {
    if (!this.authToken) {
      this.recordTest('backend', 'Vicidial Integration', false, 'No auth token available');
      return;
    }

    try {
      // Test campaigns
      const campaignsResponse = await axios.get('http://localhost:5000/api/vicidial/campaigns', {
        headers: { 'Authorization': `Bearer ${this.authToken}` }
      });

      if (Array.isArray(campaignsResponse.data) && campaignsResponse.data.length > 0) {
        this.recordTest('backend', 'Vicidial Campaigns', true, `${campaignsResponse.data.length} campaigns found`);
      } else {
        this.recordTest('backend', 'Vicidial Campaigns', false, 'No campaigns returned');
      }

      // Test agents
      const agentsResponse = await axios.get('http://localhost:5000/api/vicidial/agents', {
        headers: { 'Authorization': `Bearer ${this.authToken}` }
      });

      if (Array.isArray(agentsResponse.data) && agentsResponse.data.length > 0) {
        this.recordTest('backend', 'Vicidial Agents', true, `${agentsResponse.data.length} agents found`);
      } else {
        this.recordTest('backend', 'Vicidial Agents', false, 'No agents returned');
      }

    } catch (error) {
      this.recordTest('backend', 'Vicidial Integration', false, error.response?.data?.message || error.message);
    }
  }

  async testFrontend() {
    this.log('🌐 FRONTEND TESTING STARTED', 'info');
    console.log('='.repeat(50));

    try {
      // Initialize browser
      this.browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      this.page = await this.browser.newPage();

      // Test 1: Frontend Loading
      await this.testFrontendLoading();

      // Test 2: Login Form
      await this.testLoginForm();

      // Test 3: Dashboard Access
      await this.testDashboardAccess();

      // Test 4: Navigation
      await this.testNavigation();

      // Test 5: Bot Management UI
      await this.testBotManagementUI();

      this.log(`Frontend Tests Completed: ${this.results.frontend.passed} passed, ${this.results.frontend.failed} failed`, 'info');

    } catch (error) {
      this.recordTest('frontend', 'Frontend Testing', false, error.message);
    } finally {
      if (this.browser) {
        await this.browser.close();
      }
    }
  }

  async testFrontendLoading() {
    try {
      await this.page.goto('http://localhost:3000', { waitUntil: 'networkidle2', timeout: 30000 });
      
      const title = await this.page.title();
      const url = this.page.url();
      
      if (url.includes('localhost:3000')) {
        this.recordTest('frontend', 'Frontend Loading', true, `Page title: ${title}`);
      } else {
        this.recordTest('frontend', 'Frontend Loading', false, 'Page not accessible');
      }
    } catch (error) {
      this.recordTest('frontend', 'Frontend Loading', false, error.message);
    }
  }

  async testLoginForm() {
    try {
      // Check if login form is present
      const usernameInput = await this.page.$('input[name="username"]');
      const passwordInput = await this.page.$('input[name="password"]');
      const loginButton = await this.page.$('button[type="submit"]');

      if (usernameInput && passwordInput && loginButton) {
        this.recordTest('frontend', 'Login Form Elements', true, 'All form elements present');

        // Test form validation
        await this.page.click('button[type="submit"]');
        await this.page.waitForTimeout(1000);
        
        // Fill in login form
        await this.page.type('input[name="username"]', process.env.VICIDIAL_ADMIN_USER || '9999');
        await this.page.type('input[name="password"]', process.env.VICIDIAL_ADMIN_PASSWORD || 'kljKDOOytr789');
        
        // Select user type if available
        try {
          const userTypeSelect = await this.page.$('select[name="userType"]');
          if (userTypeSelect) {
            await this.page.select('select[name="userType"]', 'admin');
          }
        } catch (error) {
          // userType selector might not exist
        }
        
        // Submit form
        await this.page.click('button[type="submit"]');
        
        // Wait for navigation or error
        try {
          await this.page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 });
          
          const currentUrl = this.page.url();
          if (currentUrl.includes('dashboard')) {
            this.recordTest('frontend', 'Login Functionality', true, 'Successfully logged in and redirected to dashboard');
          } else {
            this.recordTest('frontend', 'Login Functionality', false, `Redirected to: ${currentUrl}`);
          }
        } catch (error) {
          // Check for error messages
          const errorElement = await this.page.$('[role="alert"]');
          if (errorElement) {
            const errorText = await this.page.evaluate(el => el.textContent, errorElement);
            this.recordTest('frontend', 'Login Functionality', false, `Error: ${errorText}`);
          } else {
            this.recordTest('frontend', 'Login Functionality', false, 'Login failed - no navigation or error');
          }
        }
      } else {
        this.recordTest('frontend', 'Login Form Elements', false, 'Form elements missing');
      }
    } catch (error) {
      this.recordTest('frontend', 'Login Form', false, error.message);
    }
  }

  async testDashboardAccess() {
    try {
      // Check if we're on dashboard
      const currentUrl = this.page.url();
      if (currentUrl.includes('dashboard')) {
        // Check for dashboard elements
        const dashboardTitle = await this.page.$('h1, h2, h3, h4, h5, h6');
        const statsCards = await this.page.$$('[class*="MuiCard"], [class*="Card"]');
        
        if (dashboardTitle && statsCards.length > 0) {
          this.recordTest('frontend', 'Dashboard Elements', true, `${statsCards.length} cards found`);
        } else {
          this.recordTest('frontend', 'Dashboard Elements', false, 'Dashboard elements not found');
        }

        // Check for navigation menu
        const navButtons = await this.page.$$('button[color="inherit"]');
        if (navButtons.length > 0) {
          this.recordTest('frontend', 'Navigation Menu', true, `${navButtons.length} nav buttons found`);
        } else {
          this.recordTest('frontend', 'Navigation Menu', false, 'Navigation menu not found');
        }
      } else {
        this.recordTest('frontend', 'Dashboard Access', false, 'Not on dashboard page');
      }
    } catch (error) {
      this.recordTest('frontend', 'Dashboard Access', false, error.message);
    }
  }

  async testNavigation() {
    try {
      // Test navigation to different pages
      const navigationTests = [
        { text: 'Bots', expectedUrl: 'bots' },
        { text: 'Campaigns', expectedUrl: 'campaigns' },
        { text: 'Agents', expectedUrl: 'agents' }
      ];

      for (const navTest of navigationTests) {
        try {
          const navButton = await this.page.evaluateHandle((text) => {
            const buttons = Array.from(document.querySelectorAll('button'));
            return buttons.find(button => button.textContent.includes(text));
          }, navTest.text);

          if (navButton) {
            await navButton.click();
            await this.page.waitForTimeout(2000);
            
            const currentUrl = this.page.url();
            if (currentUrl.includes(navTest.expectedUrl)) {
              this.recordTest('frontend', `Navigation to ${navTest.text}`, true, `Successfully navigated to ${navTest.expectedUrl}`);
            } else {
              this.recordTest('frontend', `Navigation to ${navTest.text}`, false, `Expected ${navTest.expectedUrl} but got ${currentUrl}`);
            }
          } else {
            this.recordTest('frontend', `Navigation to ${navTest.text}`, false, `${navTest.text} button not found`);
          }
        } catch (error) {
          this.recordTest('frontend', `Navigation to ${navTest.text}`, false, error.message);
        }
      }
    } catch (error) {
      this.recordTest('frontend', 'Navigation', false, error.message);
    }
  }

  async testBotManagementUI() {
    try {
      // Navigate to bots page
      await this.page.goto('http://localhost:3000/bots', { waitUntil: 'networkidle2' });
      
      // Check for bot management elements
      const createButton = await this.page.$('button');
      const botList = await this.page.$$('[class*="MuiCard"], [class*="Card"], [class*="ListItem"]');
      
      if (createButton) {
        this.recordTest('frontend', 'Bot Management UI', true, 'Bot management interface loaded');
      } else {
        this.recordTest('frontend', 'Bot Management UI', false, 'Bot management interface not found');
      }

      // Test create bot page
      try {
        await this.page.goto('http://localhost:3000/bots/create', { waitUntil: 'networkidle2' });
        
        const formElements = await this.page.$$('input, textarea, select');
        if (formElements.length > 0) {
          this.recordTest('frontend', 'Create Bot Form', true, `${formElements.length} form elements found`);
        } else {
          this.recordTest('frontend', 'Create Bot Form', false, 'Create bot form not found');
        }
      } catch (error) {
        this.recordTest('frontend', 'Create Bot Form', false, error.message);
      }

    } catch (error) {
      this.recordTest('frontend', 'Bot Management UI', false, error.message);
    }
  }

  recordTest(type, name, passed, message) {
    const test = { name, passed, message };
    this.results[type].tests.push(test);
    
    if (passed) {
      this.results[type].passed++;
      this.log(`✅ ${name}: ${message}`, 'success');
    } else {
      this.results[type].failed++;
      this.log(`❌ ${name}: ${message}`, 'error');
    }
  }

  async generateReport() {
    console.log('\n' + '='.repeat(60));
    this.log('📊 COMPREHENSIVE TEST REPORT', 'info');
    console.log('='.repeat(60));

    const totalPassed = this.results.backend.passed + this.results.frontend.passed;
    const totalFailed = this.results.backend.failed + this.results.frontend.failed;
    const totalTests = totalPassed + totalFailed;

    console.log(`\n📈 OVERALL RESULTS:`);
    console.log(`Total Tests: ${totalTests}`);
    console.log(`✅ Passed: ${totalPassed}`);
    console.log(`❌ Failed: ${totalFailed}`);
    console.log(`Success Rate: ${((totalPassed / totalTests) * 100).toFixed(1)}%`);

    console.log(`\n🔧 BACKEND RESULTS:`);
    console.log(`✅ Passed: ${this.results.backend.passed}`);
    console.log(`❌ Failed: ${this.results.backend.failed}`);

    console.log(`\n🌐 FRONTEND RESULTS:`);
    console.log(`✅ Passed: ${this.results.frontend.passed}`);
    console.log(`❌ Failed: ${this.results.frontend.failed}`);

    console.log(`\n📋 DETAILED RESULTS:`);
    console.log('-'.repeat(40));
    
    [...this.results.backend.tests, ...this.results.frontend.tests].forEach(test => {
      const status = test.passed ? '✅' : '❌';
      console.log(`${status} ${test.name}: ${test.message}`);
    });

    console.log('\n' + '='.repeat(60));
    this.log('🎉 TESTING COMPLETE!', 'success');
    console.log('='.repeat(60));
  }

  async run() {
    try {
      this.log('🚀 STARTING COMPREHENSIVE AUTOMATED TESTING', 'info');
      
      await this.testBackend();
      await this.testFrontend();
      await this.generateReport();
      
    } catch (error) {
      this.log(`💥 Testing failed: ${error.message}`, 'error');
    }
  }
}

// Run the comprehensive test suite
const testSuite = new ComprehensiveTestSuite();
testSuite.run();
