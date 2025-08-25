const puppeteer = require('puppeteer');

class WebAutomationTester {
  constructor() {
    this.browser = null;
    this.page = null;
    this.testResults = [];
  }

  async initialize() {
    console.log('🚀 Initializing web automation test...');
    this.browser = await puppeteer.launch({ 
      headless: false, // Set to true for headless mode
      devtools: false,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1280, height: 720 });
    
    // Enable console logs from the page
    this.page.on('console', msg => {
      if (msg.type() === 'error') {
        console.log(`❌ PAGE ERROR: ${msg.text()}`);
      }
    });
  }

  async log(message, type = 'info') {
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

  async testFrontendApp() {
    try {
      await this.log('Starting frontend web automation test');
      
      // Test 1: Load the frontend application
      await this.log('Test 1: Loading frontend application', 'info');
      await this.page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
      
      const title = await this.page.title();
      if (title.includes('Alphonic') || title.includes('React')) {
        await this.log('Frontend application loaded successfully', 'success');
      } else {
        throw new Error(`Unexpected page title: ${title}`);
      }

      // Test 2: Check if login page is accessible
      await this.log('Test 2: Checking login functionality', 'info');
      
      // Look for login form elements
      const loginForm = await this.page.$('form');
      const usernameInput = await this.page.$('input[name="username"], input[type="text"]');
      const passwordInput = await this.page.$('input[name="password"], input[type="password"]');
      
      if (usernameInput && passwordInput) {
        await this.log('Login form elements found', 'success');
        
        // Test login
        await this.log('Attempting to login with admin credentials', 'info');
        await this.page.type('input[name="username"], input[type="text"]', '9999');
        await this.page.type('input[name="password"], input[type="password"]', 'kljKDOOytr789');
        
        // Look for login button and click
        const loginButton = await this.page.$('button[type="submit"], button:contains("Login"), button:contains("Sign")');
        if (loginButton) {
          await loginButton.click();
          await this.log('Login button clicked', 'info');
          
          // Wait for navigation or success
          await this.page.waitForTimeout(3000);
          
          const currentUrl = this.page.url();
          if (currentUrl.includes('dashboard') || !currentUrl.includes('login')) {
            await this.log('Login successful - redirected to dashboard', 'success');
          } else {
            await this.log('Login may have failed - still on login page', 'error');
          }
        } else {
          await this.log('Login button not found', 'error');
        }
      } else {
        await this.log('Login form not found, might already be logged in', 'info');
      }

      // Test 3: Navigate to Bot Assignments
      await this.log('Test 3: Navigating to Bot Assignments', 'info');
      
      // Look for navigation menu
      const botAssignmentsLink = await this.page.$('a[href*="assignments"], a:contains("Bot Assignments"), a:contains("Assignments")');
      if (botAssignmentsLink) {
        await botAssignmentsLink.click();
        await this.page.waitForTimeout(2000);
        await this.log('Navigated to Bot Assignments page', 'success');
      } else {
        // Try direct navigation
        await this.page.goto('http://localhost:3000/assignments', { waitUntil: 'networkidle2' });
        await this.log('Direct navigation to Bot Assignments', 'info');
      }

      // Test 4: Test Quick Assign functionality
      await this.log('Test 4: Testing Quick Assign functionality', 'info');
      
      // Look for Quick Assign button
      const quickAssignButton = await this.page.$('button:contains("Quick Assign"), button:contains("quick")');
      if (quickAssignButton) {
        await quickAssignButton.click();
        await this.page.waitForTimeout(1000);
        await this.log('Quick Assign button clicked', 'success');
        
        // Look for dialog
        const dialog = await this.page.$('[role="dialog"], .MuiDialog-root');
        if (dialog) {
          await this.log('Quick Assign dialog opened', 'success');
          
          // Fill in the form
          const botNameInput = await this.page.$('input[placeholder*="bot"], input[label*="Bot"], input[label*="Name"]');
          const agentSelect = await this.page.$('select, [role="combobox"]');
          
          if (botNameInput) {
            await botNameInput.type('Web Automation Test Bot');
            await this.log('Bot name entered', 'success');
          }
          
          // Try to submit or find submit button
          const submitButton = await this.page.$('button:contains("Quick Assign"), button:contains("Assign"), button[type="submit"]');
          if (submitButton) {
            await this.log('Submit button found but not clicking to avoid actual assignment', 'info');
            // Don't actually submit to avoid creating test data
            
            // Close dialog instead
            const cancelButton = await this.page.$('button:contains("Cancel")');
            if (cancelButton) {
              await cancelButton.click();
              await this.log('Dialog closed', 'success');
            }
          }
        } else {
          await this.log('Quick Assign dialog not found', 'error');
        }
      } else {
        await this.log('Quick Assign button not found', 'error');
      }

    } catch (error) {
      await this.log(`Test failed: ${error.message}`, 'error');
    }
  }

  async testHTMLTestPage() {
    try {
      await this.log('Testing HTML test page functionality', 'info');
      
      // Navigate to HTML test page
      await this.page.goto('http://localhost:3000/test-frontend.html', { waitUntil: 'networkidle2' });
      await this.log('HTML test page loaded', 'success');
      
      // Test authentication button
      const authButton = await this.page.$('button[onclick="testAuth()"]');
      if (authButton) {
        await this.log('Testing authentication via HTML page', 'info');
        await authButton.click();
        await this.page.waitForTimeout(3000);
        
        // Check for success message
        const authResults = await this.page.$('#auth-result');
        if (authResults) {
          const resultsText = await this.page.evaluate(element => element.textContent, authResults);
          if (resultsText.includes('✅') || resultsText.includes('successful')) {
            await this.log('HTML authentication test passed', 'success');
          } else {
            await this.log(`HTML authentication test results: ${resultsText}`, 'info');
          }
        }
      }
      
      // Test bot creation button
      const createBotButton = await this.page.$('button[onclick="testCreateBot()"]');
      if (createBotButton) {
        await this.log('Testing bot creation via HTML page', 'info');
        await createBotButton.click();
        await this.page.waitForTimeout(3000);
        
        const botResults = await this.page.$('#bot-result');
        if (botResults) {
          const resultsText = await this.page.evaluate(element => element.textContent, botResults);
          if (resultsText.includes('✅') || resultsText.includes('successful')) {
            await this.log('HTML bot creation test passed', 'success');
          } else {
            await this.log(`HTML bot creation results: ${resultsText}`, 'info');
          }
        }
      }
      
      // Test Quick Assign button
      const quickAssignButton = await this.page.$('button[onclick="testQuickAssign()"]');
      if (quickAssignButton) {
        await this.log('Testing Quick Assign via HTML page', 'info');
        await quickAssignButton.click();
        await this.page.waitForTimeout(10000); // Wait longer for Quick Assign
        
        const quickAssignResults = await this.page.$('#quick-assign-result');
        if (quickAssignResults) {
          const resultsText = await this.page.evaluate(element => element.textContent, quickAssignResults);
          if (resultsText.includes('✅') || resultsText.includes('successful')) {
            await this.log('HTML Quick Assign test passed', 'success');
          } else {
            await this.log(`HTML Quick Assign results: ${resultsText}`, 'info');
          }
        }
      }
      
    } catch (error) {
      await this.log(`HTML test page error: ${error.message}`, 'error');
    }
  }

  async runAllTests() {
    try {
      await this.initialize();
      
      await this.log('🧪 Starting comprehensive web automation tests');
      
      // Test the HTML test page first (easier to test)
      await this.testHTMLTestPage();
      
      // Test the main React application
      await this.testFrontendApp();
      
      await this.generateReport();
      
    } catch (error) {
      await this.log(`Overall test failure: ${error.message}`, 'error');
    } finally {
      if (this.browser) {
        await this.browser.close();
      }
    }
  }

  async generateReport() {
    const successCount = this.testResults.filter(r => r.type === 'success').length;
    const errorCount = this.testResults.filter(r => r.type === 'error').length;
    const totalCount = this.testResults.length;

    console.log('\n=== WEB AUTOMATION TEST REPORT ===');
    console.log(`Total tests: ${totalCount}`);
    console.log(`Successful: ${successCount}`);
    console.log(`Errors: ${errorCount}`);
    console.log(`Success rate: ${Math.round((successCount / totalCount) * 100)}%`);
    console.log('=====================================\n');

    // Show detailed results
    console.log('📋 Detailed Results:');
    this.testResults.forEach(result => {
      const icon = result.type === 'success' ? '✅' : result.type === 'error' ? '❌' : 'ℹ️';
      console.log(`${icon} ${result.message}`);
    });
  }
}

// Run the tests
async function runWebAutomationTests() {
  const tester = new WebAutomationTester();
  await tester.runAllTests();
}

// Execute if run directly
if (require.main === module) {
  runWebAutomationTests().catch(console.error);
}

module.exports = WebAutomationTester;
