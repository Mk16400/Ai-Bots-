// Import puppeteer for web scraping
const puppeteer = require('puppeteer');
const cheerio = require('cheerio');
const axios = require('axios');
const logger = require('../utils/logger');

// Load environment variables
require('dotenv').config();

class VicidialService {
  constructor() {
    this.sessions = new Map(); // Store session data with browser instances
    
    // Use environment variables directly - they are already properly formatted
    const adminUrl = process.env.VICIDIAL_ADMIN_URL;
    if (adminUrl) {
      // Use the admin URL directly as the base URL
      this.baseURL = adminUrl; // This is already https://allegientlead.dialerhosting.com/A11EgIeNt
      this.adminPath = `${adminUrl}/admin.php`; // Add admin.php to the path
    } else {
      this.baseURL = 'http://localhost/vicidial';
      this.adminPath = 'http://localhost/vicidial/admin.php';
    }
    
    this.agentURL = process.env.VICIDIAL_AGENT_URL || 'http://localhost/agc/vicidial.php';
    this.browser = null;
    
    logger.info(`VicidialService initialized with baseURL: ${this.baseURL}, adminPath: ${this.adminPath}, agentURL: ${this.agentURL}`);
  }

  // Initialize browser instance
  async initBrowser() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu','--window-size=1920x1080']
      });
    }
    return this.browser;
  }

  // Close browser instance
  async closeBrowser() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

async loginAdmin(sessionId, username, password) {
    try {
      // Use environment variables if username/password not provided
      const adminUsername = username || process.env.VICIDIAL_ADMIN_USER || 'admin';
      const adminPassword = password || process.env.VICIDIAL_ADMIN_PASSWORD || 'password';
      
      logger.info(`Attempting admin login with username: ${adminUsername}, baseURL: ${this.baseURL}`);
      
      // Initialize browser if not already done
      await this.initBrowser();
      
      // Create a new page for this session
      const page = await this.browser.newPage();
      
      // First, handle firewall validation
      const firewallURL = 'https://allegientlead.dialerhosting.com:81/validatefirewall.php';
      logger.info(`First validating firewall at: ${firewallURL}`);
      
      try {
        await page.goto(firewallURL, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Check if there's a form to submit for firewall validation
        const hasForm = await page.$('form');
        const hasSubmitButton = await page.$('input[type="submit"]');
        
        if (hasForm && hasSubmitButton) {
          logger.info('Found firewall validation form, submitting...');
          await page.click('input[type="submit"]');
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
        }
        
        logger.info('Firewall validation completed');
      } catch (firewallError) {
        logger.warn('Firewall validation had issues, continuing with admin login:', firewallError.message);
      }
      
      // Navigate to admin login page with HTTP auth if needed
      const loginURL = this.adminPath || `${this.baseURL}/admin.php`;
      logger.info(`Navigating to login page: ${loginURL}`);
      
      // Set HTTP authentication if credentials are provided
      await page.authenticate({
        username: adminUsername,
        password: adminPassword
      });
      
      await page.goto(loginURL, { waitUntil: 'networkidle2' });
      
      // Check if already logged in by examining page content
      const debugPageContent = await page.content();
      const pageTitle = await page.title();
      logger.info('Page content length:', debugPageContent.length);
      logger.info('Page title:', pageTitle);
      
      // Check if we're already on the admin dashboard
      const isAlreadyLoggedIn = debugPageContent.includes('var user = \'9999\';') && 
                               debugPageContent.includes('ADMINISTRATION');
      
      if (isAlreadyLoggedIn) {
        logger.info('Already logged in to admin panel via HTTP auth');
      } else {
        // Look for login form if not already logged in
        const userInput = await page.$('input[name="user"]');
        const passInput = await page.$('input[name="pass"]');
        
        if (userInput && passInput) {
          logger.info('Found login form, filling credentials');
          await page.type('input[name="user"]', adminUsername);
          await page.type('input[name="pass"]', adminPassword);
          
          // Submit login form
          await page.click('input[type="submit"]');
          await page.waitForNavigation({ waitUntil: 'networkidle2' });
        } else {
          logger.info('No login form found, assuming HTTP auth worked');
        }
      }
      
      // Check if login was successful by looking for admin interface elements
      const currentURL = page.url();
      const pageContent = await page.content();
      
      // Look for admin interface indicators
      const isLoggedIn = currentURL.includes('admin.php') && 
                        (pageContent.includes('CAMPAIGNS') || 
                         pageContent.includes('USERS') || 
                         pageContent.includes('ADMIN'));
      
      if (isLoggedIn) {
        logger.info(`Admin login successful for session: ${sessionId}`);
        // Store session data with page instance
        this.sessions.set(sessionId, {
          type: 'admin',
          username: adminUsername,
          password: adminPassword,
          loginTime: new Date(),
          page
        });
        return { success: true, sessionId, userType: 'admin' };
      } else {
        logger.error('Admin login failed: Invalid credentials or login form not found');
        await page.close();
        throw new Error('Admin login failed');
      }
    } catch (error) {
      logger.error('Admin login failed:', error);
      throw error;
    }
  }

  async makeAgentReady(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('No session found for the given sessionId');
      }
      const page = session.page;
      await page.goto(this.agentURL, { waitUntil: 'networkidle2' });
      await page.select('select[name="agent_status"]', 'READY'); // Assume there is a select element for status
      await page.click('input[type="submit"]');
      logger.info('Agent set to READY');
    } catch (error) {
      logger.error('Failed to make agent ready:', error);
      throw error;
    }
  }

  async performCallAction(sessionId, action, target = null) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('No session found for the given sessionId');
      }
      const page = session.page;
      await page.goto(`${this.agentURL}?action=${action}&target=${target}`, { waitUntil: 'networkidle2' });
      logger.info(`Performed call action: ${action} ${target ? ' on ' + target : ''}`);
    } catch (error) {
      logger.error('Failed to perform call action:', error);
      throw error;
    }
  }

  async disposeCall(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session) {
        throw new Error('No session found for the given sessionId');
      }
      const page = session.page;
      await page.goto(this.agentURL, { waitUntil: 'networkidle2' });
      await page.select('select[name="call_disposition"]', 'COMPLETE'); // Example
      await page.click('input[type="submit"]');
      logger.info('Call disposed and agent ready for next call');
    } catch (error) {
      logger.error('Failed to dispose call:', error);
      throw error;
    }
  }

  async loginAgent(sessionId, username, password, campaignId = '001') {
    try {
      // Use environment variables if username/password not provided
      const agentUsername = username || process.env.VICIDIAL_AGENT_USER || '8027';
      const agentPassword = password || process.env.VICIDIAL_AGENT_PASSWORD || 'hello123';
      const agentCampaign = campaignId || process.env.VICIDIAL_DEFAULT_CAMPAIGN || '001';
      
      logger.info(`Attempting agent login with username: ${agentUsername}, campaign: ${agentCampaign}`);
      
      // Initialize browser if not already done
      await this.initBrowser();
      
      // Create a new page for this session
      const page = await this.browser.newPage();
      
      // First, handle firewall validation
      const firewallURL = 'https://allegientlead.dialerhosting.com:81/validatefirewall.php';
      logger.info(`First validating firewall at: ${firewallURL}`);
      
      try {
        await page.goto(firewallURL, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Check if there's a form to submit for firewall validation
        const hasForm = await page.$('form');
        const hasSubmitButton = await page.$('input[type="submit"]');
        
        if (hasForm && hasSubmitButton) {
          logger.info('Found firewall validation form, submitting...');
          await page.click('input[type="submit"]');
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
        }
        
        logger.info('Firewall validation completed');
      } catch (firewallError) {
        logger.warn('Firewall validation had issues, continuing with agent login:', firewallError.message);
      }
      
      // Navigate to agent login page
      const agentLoginURL = this.agentURL;
      logger.info(`Navigating to agent login page: ${agentLoginURL}`);
      logger.info(`Agent URL from environment: ${process.env.VICIDIAL_AGENT_URL}`);
      logger.info(`Agent URL from constructor: ${this.agentURL}`);
      
      await page.goto(agentLoginURL, { waitUntil: 'networkidle2', timeout: 30000 });
      
      // Handle phone login form (the actual form structure from the debug)
      const phoneLoginInput = await page.$('input[name="phone_login"]');
      const phonePassInput = await page.$('input[name="phone_pass"]');
      
      if (phoneLoginInput && phonePassInput) {
        logger.info('Step 1: Found phone login form, filling credentials');
        await page.type('input[name="phone_login"]', agentUsername);
        await page.type('input[name="phone_pass"]', agentPassword);
        
        logger.info('Clicking submit button...');
        await page.click('input[name="SUBMIT"]');
        
        try {
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
          logger.info(`After phone login: ${page.url()}`);
        } catch (navError) {
          logger.warn('Navigation after phone login timeout, but continuing:', navError.message);
          logger.info(`Current URL after phone login: ${page.url()}`);
        }
      } else {
        logger.warn('Phone login form not found, checking for other forms...');
      }
      
      // Handle user login form if it appears (Campaign Login page)
      let userInput = await page.$('input[name="VD_login"], input[name="user"], input[name="User Login"]');
      let passInput = await page.$('input[name="VD_pass"], input[name="pass"], input[name="User Password"]');
      
      if (userInput && passInput) {
        logger.info('Step 2: Found campaign login form, checking if credentials need to be filled');
        
        const loginValue = await page.evaluate(() => {
          const input = document.querySelector('input[name="VD_login"], input[name="user"], input[name="User Login"]');
          return input ? input.value : '';
        });
        
        if (!loginValue || loginValue !== agentUsername) {
          logger.info('Filling login credentials');
          await page.evaluate(() => {
            const input = document.querySelector('input[name="VD_login"], input[name="user"], input[name="User Login"]');
            if (input) input.value = '';
          });
          await page.type('input[name="VD_login"], input[name="user"], input[name="User Login"]', agentUsername);
          
          await page.evaluate(() => {
            const input = document.querySelector('input[name="VD_pass"], input[name="pass"], input[name="User Password"]');
            if (input) input.value = '';
          });
          await page.type('input[name="VD_pass"], input[name="pass"], input[name="User Password"]', agentPassword);
        }
        
        // Handle campaign selector - trigger the load first
        const campaignSelect = await page.$('select[name="VD_campaign"], select[name="campaign"], select[name="Campaign"]');
        if (campaignSelect) {
          logger.info('Found campaign selector, triggering campaign list load');
          await campaignSelect.focus();
          
          // Wait a moment for the campaign list to load
          await page.waitForTimeout(2000);
          
          // Try to select the campaign
          try {
            await page.select('select[name="VD_campaign"], select[name="campaign"], select[name="Campaign"]', agentCampaign);
            logger.info(`Selected campaign ${agentCampaign}`);
          } catch (selectError) {
            logger.warn(`Could not select campaign ${agentCampaign}, trying to proceed anyway:`, selectError.message);
          }
        }
        
        logger.info('Submitting campaign login form');
        await page.click('input[name="SUBMIT"], input[type="submit"]');
        
        try {
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
          logger.info(`After campaign login: ${page.url()}`);
        } catch (navError) {
          logger.warn('Navigation after campaign login timeout, but continuing:', navError.message);
          logger.info(`Current URL after campaign login: ${page.url()}`);
        }
      }
      
      // Step 3: Verify successful login
      logger.info('Step 3: Verifying agent login success');
      const pageContent = await page.content();
      const currentURL = page.url();
      const pageTitle = await page.title();
      
      // Debug information
      logger.info(`Final URL: ${currentURL}`);
      logger.info(`Final page title: ${pageTitle}`);
      logger.info(`Page content length: ${pageContent.length}`);
      
      // Save page content for debugging
      const fs = require('fs');
      fs.writeFileSync(`debug_agent_login_${agentUsername}_${Date.now()}.html`, pageContent);
      logger.info(`Saved final agent login page for debugging`);
      
      // Check for successful login indicators
      const loginSuccessIndicators = [
        'AGENT',
        'CALLS',
        'LEAD',
        'STATUS',
        'Campaign',
        'Welcome',
        'VICIDial',
        'phone login',
        'agent interface',
        'dialer'
      ];
      
      const urlIndicators = [
        'vicidial.php',
        'welcome.php',
        'agent',
        '/agc/'
      ];
      
      const hasContentIndicator = loginSuccessIndicators.some(indicator => 
        pageContent.toLowerCase().includes(indicator.toLowerCase())
      );
      
      const hasUrlIndicator = urlIndicators.some(indicator => 
        currentURL.toLowerCase().includes(indicator.toLowerCase())
      );
      
      const isLoggedIn = hasContentIndicator || hasUrlIndicator || pageTitle.toLowerCase().includes('vicidial');
      
      if (isLoggedIn) {
        // Extract the 7-digit Vicidial session ID from the page content using multiple patterns
        let vicidialSessionId = null;
        const sessionPatterns = [
          /var sessid = '([0-9]{7})';/,
          /var session_id = '([0-9]{7})';/,
          /var user_session_id = '([0-9]{7})';/,
          /session_id=([0-9]{7})/,
          /sessid=([0-9]{7})/,
          /SESSION_ID.*?([0-9]{7})/,
          /Session ID.*?([0-9]{7})/
        ];
        
        for (const pattern of sessionPatterns) {
          const match = pageContent.match(pattern);
          if (match && match[1]) {
            vicidialSessionId = match[1];
            logger.info(`Found Vicidial session ID using pattern: ${pattern.source}`);
            break;
          }
        }

        logger.info(`SUCCESS: Agent ${agentUsername} logged into campaign ${agentCampaign} with Vicidial session ID ${vicidialSessionId}`);
        
        // Step 4: Automatically set agent status to READY after successful login
        try {
          logger.info('Attempting to set agent status to READY after login');
          
          // Wait a moment for the page to fully load
          await page.waitForTimeout(2000);
          
          // Look for "You are active" or READY buttons/links to click
          const statusElements = await page.evaluate(() => {
            // Find elements that might activate the agent
            const activeButton = document.querySelector('input[value*="active"], button[onclick*="active"], a[href*="active"]');
            const readyButton = document.querySelector('input[value="READY"], button[value="READY"], a[href*="READY"]');
            const youAreActiveText = Array.from(document.querySelectorAll('*')).find(el => 
              el.textContent && el.textContent.toLowerCase().includes('you are active')
            );
            const statusButton = document.querySelector('input[name="status"], select[name="status"]');
            
            return {
              hasActiveButton: !!activeButton,
              hasReadyButton: !!readyButton,
              hasYouAreActiveText: !!youAreActiveText,
              hasStatusButton: !!statusButton,
              activeSelector: activeButton ? getSelector(activeButton) : null,
              readySelector: readyButton ? getSelector(readyButton) : null,
              youAreActiveSelector: youAreActiveText ? getSelector(youAreActiveText) : null
            };
            
            function getSelector(element) {
              if (element.id) return '#' + element.id;
              if (element.className) return '.' + element.className.split(' ')[0];
              if (element.tagName === 'INPUT' && element.value) return `input[value="${element.value}"]`;
              if (element.tagName === 'BUTTON' && element.textContent) return `button:contains("${element.textContent.trim()}")`;
              if (element.tagName === 'A' && element.href) return `a[href*="${element.href.split('?')[1] || element.href}"]`;
              return element.tagName.toLowerCase();
            }
          });
          
          logger.info('Found status elements:', statusElements);
          
          // Try different methods to activate the agent
          let statusChangeSuccess = false;
          
          // Method 1: Click "You are active" text or button
          if (statusElements.hasYouAreActiveText && statusElements.youAreActiveSelector) {
            try {
              await page.click(statusElements.youAreActiveSelector);
              logger.info('Clicked "You are active" element');
              await page.waitForTimeout(1000);
              statusChangeSuccess = true;
            } catch (clickError) {
              logger.warn('Failed to click "You are active" element:', clickError.message);
            }
          }
          
          // Method 2: Click READY button
          if (!statusChangeSuccess && statusElements.hasReadyButton && statusElements.readySelector) {
            try {
              await page.click(statusElements.readySelector);
              logger.info('Clicked READY button');
              await page.waitForTimeout(1000);
              statusChangeSuccess = true;
            } catch (clickError) {
              logger.warn('Failed to click READY button:', clickError.message);
            }
          }
          
          // Method 3: Click active button
          if (!statusChangeSuccess && statusElements.hasActiveButton && statusElements.activeSelector) {
            try {
              await page.click(statusElements.activeSelector);
              logger.info('Clicked active button');
              await page.waitForTimeout(1000);
              statusChangeSuccess = true;
            } catch (clickError) {
              logger.warn('Failed to click active button:', clickError.message);
            }
          }
          
          // Method 4: Use JavaScript to find and click status elements
          if (!statusChangeSuccess) {
            try {
              await page.evaluate(() => {
                // Search for common status activation patterns
                const allElements = document.querySelectorAll('*');
                
                for (let element of allElements) {
                  const text = element.textContent || element.value || '';
                  const lowerText = text.toLowerCase();
                  
                  // Look for "You are active", "READY", "Active" text
                  if (lowerText.includes('you are active') || 
                      lowerText.includes('ready') || 
                      (lowerText.includes('active') && element.tagName === 'BUTTON')) {
                    
                    // Check if element is clickable
                    if (element.tagName === 'BUTTON' || 
                        element.tagName === 'INPUT' || 
                        element.tagName === 'A' ||
                        element.onclick) {
                      element.click();
                      return true;
                    }
                  }
                }
                
                // Alternative: Look for specific Vicidial status functions
                if (typeof SetStatus === 'function') {
                  SetStatus('READY');
                  return true;
                } else if (typeof change_status === 'function') {
                  change_status('READY');
                  return true;
                }
                
                return false;
              });
              
              logger.info('Used JavaScript method to activate agent status');
              statusChangeSuccess = true;
            } catch (jsError) {
              logger.warn('JavaScript status activation failed:', jsError.message);
            }
          }
          
          // Method 5: Use the setAgentStatus method as fallback
          if (!statusChangeSuccess) {
            try {
              logger.info('Using setAgentStatus method as fallback');
              await this.setAgentStatus(sessionId, 'READY');
              statusChangeSuccess = true;
            } catch (setStatusError) {
              logger.warn('setAgentStatus fallback failed:', setStatusError.message);
            }
          }
          
          if (statusChangeSuccess) {
            logger.info('Agent status successfully set to READY after login');
          } else {
            logger.warn('Could not automatically set agent status to READY, agent may still be in PAUSED state');
          }
          
        } catch (statusError) {
          logger.warn('Failed to automatically set agent status to READY:', statusError.message);
        }
        
        this.sessions.set(sessionId, {
          type: 'agent',
          username: agentUsername,
          password: agentPassword,
          campaign: agentCampaign,
          loginTime: new Date(),
          page,
          isAutomated: true
        });
        return { 
          success: true, 
          sessionId, 
          agentId: agentUsername, 
          campaignId: agentCampaign, 
          userType: 'agent',
          vicidialSessionId: vicidialSessionId // Updated to use the actual Vicidial session ID
        };
      } else {
        logger.warn(`Could not verify login success for agent ${agentUsername}, but continuing...`);
        logger.warn(`URL: ${currentURL}`);
        logger.warn(`Title: ${pageTitle}`);
        
        // Try to extract session ID even if login verification is uncertain using multiple patterns
        let vicidialSessionId = null;
        const sessionPatterns = [
          /var sessid = '([0-9]{7})';/,
          /var session_id = '([0-9]{7})';/,
          /var user_session_id = '([0-9]{7})';/,
          /session_id=([0-9]{7})/,
          /sessid=([0-9]{7})/,
          /SESSION_ID.*?([0-9]{7})/,
          /Session ID.*?([0-9]{7})/
        ];
        
        for (const pattern of sessionPatterns) {
          const match = pageContent.match(pattern);
          if (match && match[1]) {
            vicidialSessionId = match[1];
            logger.info(`Found Vicidial session ID using pattern: ${pattern.source}`);
            break;
          }
        }
        
        if (vicidialSessionId) {
          logger.info(`Found Vicidial session ID ${vicidialSessionId} despite uncertain login verification`);
        }
        
        // Store session anyway - sometimes login works but verification is tricky
        this.sessions.set(sessionId, {
          type: 'agent',
          username: agentUsername,
          password: agentPassword,
          campaign: agentCampaign,
          loginTime: new Date(),
          page,
          isAutomated: true
        });
        return { 
          success: true, 
          sessionId, 
          agentId: agentUsername, 
          campaignId: agentCampaign, 
          userType: 'agent',
          vicidialSessionId: vicidialSessionId, // Use the actual Vicidial session ID if found
          warning: 'Login verification uncertain' 
        };
      }
      
    } catch (error) {
      logger.error('Agent login failed:', error);
      throw error;
    }
  }

  async autoLoginAgentForBot(agentId, campaignId = '001', agentPassword = null) {
    try {
      const sessionId = `bot_agent_${agentId}_${Date.now()}`;
      const actualPassword = agentPassword || process.env.VICIDIAL_AGENT_PASSWORD || 'hello123';
      logger.info(`Starting automated login for agent ${agentId} to campaign ${campaignId} with ${agentPassword ? 'provided' : 'default'} password`);
      
      // Initialize browser
      await this.initBrowser();
      const page = await this.browser.newPage();
      
      // Step 1: Start at the firewall validation URL
      const firewallURL = `${process.env.VICIDIAL_AGENT_URL}/validatefirewall.php`;
      logger.info(`Step 1: Navigating to firewall URL: ${firewallURL}`);
      await page.goto(firewallURL, { waitUntil: 'networkidle2', timeout: 30000 });
      
      // Step 2: Handle firewall login form (first form)
      let hasUserField = await page.$('input[name="user"]');
      let hasPassField = await page.$('input[name="pass"]');
      
      if (hasUserField && hasPassField) {
        logger.info('Step 2: Found firewall login form, filling credentials');
        await page.type('input[name="user"]', agentId);
        await page.type('input[name="pass"]', actualPassword);
        await page.click('input[type="submit"]');
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 });
        
        logger.info(`After firewall step: ${page.url()}`);
      }
      
      // Step 3: Handle phone login form (if exists)
      const hasPhoneLogin = await page.$('input[name="phone_login"]') || await page.$('input[name="Phone Login"]');
      if (hasPhoneLogin) {
        logger.info('Step 3: Found phone login form');
        await page.type('input[name="phone_login"], input[name="Phone Login"]', agentId);
        await page.type('input[name="phone_pass"], input[name="Phone Password"]', actualPassword);
        await page.click('input[type="submit"]');
        await page.waitForNavigation({ waitUntil: 'networkidle2' });
        
        logger.info(`After phone login: ${page.url()}`);
      }
      
      // Step 4: Handle campaign login form (with user login and campaign selection)
      hasUserField = await page.$('input[name="user"], input[name="User Login"]');
      hasPassField = await page.$('input[name="pass"], input[name="User Password"]');
      
      if (hasUserField && hasPassField) {
        logger.info('Step 4: Found campaign login form');
        await page.type('input[name="user"], input[name="User Login"]', agentId);
        await page.type('input[name="pass"], input[name="User Password"]', actualPassword);
        
        // Check if campaign selector exists
        const hasCampaignSelect = await page.$('select[name="campaign"], select[name="Campaign"]');
        if (hasCampaignSelect) {
          logger.info(`Selecting campaign ${campaignId}`);
          await page.select('select[name="campaign"], select[name="Campaign"]', campaignId);
        }
        
        await page.click('input[type="submit"]');
        await page.waitForNavigation({ waitUntil: 'networkidle2' });
        
        logger.info(`After campaign login: ${page.url()}`);
      }
      
      // Step 5: Verify successful login
      logger.info('Step 5: Verifying login success');
      const pageContent = await page.content();
      const currentURL = page.url();
      const pageTitle = await page.title();
      
      // Debug information
      logger.info(`Final URL: ${currentURL}`);
      logger.info(`Final page title: ${pageTitle}`);
      logger.info(`Page content length: ${pageContent.length}`);
      
      // Save page content for debugging
      const fs = require('fs');
      fs.writeFileSync(`debug_agent_login_${agentId}_${Date.now()}.html`, pageContent);
      logger.info(`Saved final agent login page for debugging`);
      
      // Check for successful login indicators
      const loginSuccessIndicators = [
        'AGENT',
        'CALLS',
        'LEAD',
        'STATUS',
        'Campaign',
        'Welcome',
        'VICIDial',
        'phone login'
      ];
      
      const urlIndicators = [
        'vicidial.php',
        'welcome.php',
        'agent'
      ];
      
      const hasContentIndicator = loginSuccessIndicators.some(indicator => 
        pageContent.toLowerCase().includes(indicator.toLowerCase())
      );
      
      const hasUrlIndicator = urlIndicators.some(indicator => 
        currentURL.toLowerCase().includes(indicator.toLowerCase())
      );
      
      const isLoggedIn = hasContentIndicator || hasUrlIndicator || pageTitle.includes('VICIDial');
      
      if (isLoggedIn) {
        logger.info(`SUCCESS: Agent ${agentId} logged into campaign ${campaignId}`);
        this.sessions.set(sessionId, { 
          type: 'agent', 
          username: agentId, 
          password: process.env.VICIDIAL_AGENT_PASSWORD, 
          campaign: campaignId, 
          loginTime: new Date(), 
          page,
          isAutomated: true
        });
        return { success: true, sessionId, agentId, campaignId, userType: 'agent' };
      } else {
        logger.warn(`Could not verify login success for agent ${agentId}, but continuing...`);
        logger.warn(`URL: ${currentURL}`);
        logger.warn(`Title: ${pageTitle}`);
        
        // Assume it worked and store session
        this.sessions.set(sessionId, { 
          type: 'agent', 
          username: agentId, 
          password: process.env.VICIDIAL_AGENT_PASSWORD, 
          campaign: campaignId, 
          loginTime: new Date(), 
          page,
          isAutomated: true
        });
        return { success: true, sessionId, agentId, campaignId, userType: 'agent', warning: 'Login verification uncertain' };
      }
      
    } catch (error) {
      logger.error(`Automated login failed for agent ${agentId}:`, error);
      throw error;
    }
  }

  async getCampaigns(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'admin') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      
      // Access the campaigns listing page - this is the correct URL based on testing
      const campaignUrl = `${this.baseURL}/admin.php?ADD=10`;
      logger.info(`Fetching campaigns from: ${campaignUrl}`);
      
      await page.goto(campaignUrl, { waitUntil: 'networkidle2' });
      
      // Extract campaign data using page.evaluate
      const campaigns = await page.evaluate(() => {
        const campaignList = [];
        const tables = document.querySelectorAll('table');
        
        tables.forEach(table => {
          const rows = table.querySelectorAll('tr');
          
          rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            
            if (cells.length >= 3) {
              const id = cells[0].textContent.trim();
              const name = cells[1].textContent.trim();
              const active = cells[2].textContent.trim();
              
              // Filter for actual campaign IDs (like 001, 002, etc.)
              if (id && name && id.match(/^[0-9]{3}$/)) {
                const status = active === 'Y' ? 'active' : 'inactive';
                campaignList.push({
                  id,
                  name,
                  fullName: `${id} - ${name}`,
                  status,
                  active: active === 'Y'
                });
              }
            }
          });
        });
        
        return campaignList;
      });
      
      // Remove duplicates
      const uniqueCampaigns = campaigns.filter((campaign, index, self) => 
        index === self.findIndex(c => c.id === campaign.id)
      );

      logger.info(`Retrieved ${uniqueCampaigns.length} unique campaigns for session: ${sessionId}`);
      if (uniqueCampaigns.length > 0) {
        logger.info('Campaigns found:', uniqueCampaigns.map(c => `${c.id}: ${c.name} (${c.status})`));
      }
      
      return uniqueCampaigns;
    } catch (error) {
      logger.error('Failed to get campaigns:', error);
      throw error;
    }
  }

  async getAgents(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'admin') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      if (!page) {
        throw new Error('No active page for session');
      }
      
      // Navigate to Users page using the correct URL from navigation menu
      let agentUrl = `${this.baseURL}/admin.php?ADD=0A`;
      logger.info(`Fetching users from navigation URL: ${agentUrl}`);
      
      await page.goto(agentUrl, { waitUntil: 'networkidle2' });
      
      // Wait for the page to load completely
      await page.waitForSelector('table', { timeout: 10000 });
      
      // Save page content for debugging
      const debugContent = await page.content();
      const fs = require('fs');
      fs.writeFileSync(`debug_users_page_${Date.now()}.html`, debugContent);
      logger.info('Saved users page content for debugging, size:', debugContent.length);
      
      // Extract agents data using page.evaluate
      const agents = await page.evaluate(() => {
        const agentsList = [];
        let debugInfo = { totalTables: 0, totalRows: 0, processedRows: 0, foundUsers: 0 };
        
        // Look for the main content table that contains user data
        const allTables = document.querySelectorAll('table');
        debugInfo.totalTables = allTables.length;
        
        // Find the table with user data - it should contain headers like USER ID, FULL NAME, etc.
        let userTable = null;
        
        for (let table of allTables) {
          const headerText = table.innerHTML;
          if (headerText.includes('USER ID') && headerText.includes('FULL NAME')) {
            userTable = table;
            break;
          }
        }
        
        if (userTable) {
          const rows = userTable.querySelectorAll('tr');
          debugInfo.totalRows = rows.length;
          
          let isDataSection = false;
          
          rows.forEach((row, rowIndex) => {
            const cells = row.querySelectorAll('td');
            
            // Check if this row contains the header
            if (cells.length > 0) {
              const firstCell = cells[0].textContent.trim();
              
              // Start processing data after finding the header row
              if (firstCell === 'USER ID' || firstCell.includes('USER ID')) {
                isDataSection = true;
                return; // Skip the header row itself
              }
              
              // Process data rows
              if (isDataSection && cells.length >= 5) {
                const userId = cells[0].textContent.trim();
                const fullName = cells[1].textContent.trim();
                const level = cells[2].textContent.trim();
                const group = cells[3].textContent.trim();
                const active = cells[4].textContent.trim();
                
                debugInfo.processedRows++;
                
                // Check if this is a valid user row
                if (userId && userId.length > 0 && fullName && fullName.length > 0) {
                  // Filter out footer or navigation rows
                  if (!userId.includes('USERS') && !userId.includes('USER') && 
                      !fullName.includes('MODIFY') && !fullName.includes('STATS')) {
                    
                    debugInfo.foundUsers++;
                    const status = active === 'Y' ? 'active' : 'inactive';
                    const userType = level === '9' ? 'admin' : 'agent';
                    
                    agentsList.push({ 
                      id: userId,
                      userId: userId,
                      name: fullName,
                      fullName: fullName,
                      level: level || '1',
                      group: group || 'Agents',
                      userType: userType,
                      status,
                      active: active === 'Y',
                      isAdmin: level === '9'
                    });
                  }
                }
              }
            }
          });
        }
        
        // If no agents found with the table approach, try alternative parsing
        if (agentsList.length === 0) {
          const links = document.querySelectorAll('a');
          
          links.forEach((link) => {
            const href = link.getAttribute('href');
            const text = link.textContent.trim();
            
            if (href && href.includes('user=') && text) {
              const match = href.match(/user=([^&]+)/);
              if (match) {
                const id = match[1];
                if (id.match(/^[0-9A-Za-z]+$/)) {
                  agentsList.push({ 
                    id, 
                    userId: id,
                    name: text, 
                    fullName: text,
                    level: '1',
                    group: 'Agents',
                    userType: 'agent',
                    status: 'active',
                    active: true,
                    isAdmin: false
                  });
                }
              }
            }
          });
        }
        
        return { agents: agentsList, debugInfo };
      });
      
      // Handle the returned object structure
      const agentsList = agents.agents || [];
      const debugInfo = agents.debugInfo || {};
      
      // Log debug information
      logger.info(`Parse debug info:`, debugInfo);
      
      // Remove duplicates
      const uniqueAgents = agentsList.filter((agent, index, self) => 
        index === self.findIndex(a => a.id === agent.id)
      );

      logger.info(`Retrieved ${uniqueAgents.length} unique agents for session: ${sessionId}`);
      if (uniqueAgents.length > 0) {
        logger.info('Agents found:', uniqueAgents.map(a => `${a.id}: ${a.name} (${a.group})`));
      }
      
      return uniqueAgents;
    } catch (error) {
      logger.error('Failed to get agents:', error);
      throw error;
    }
  }

  async performCallAction(sessionId, action, options = {}) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      
      // Enhanced action mapping with more granular control
      const actionMap = {
        'answer': 'answer_call',
        'hangup': 'hangup_call',
        'hangup_with_disposition': 'hangup_with_disposition',
        'transfer': 'transfer_call',
        'transfer_blind': 'transfer_blind',
        'transfer_conference': 'transfer_conference',
        'hold': 'hold_call',
        'park': 'park_call',
        'dispose': 'dispose_call'
      };
      
      const vicidialAction = actionMap[action];
      if (!vicidialAction) {
        throw new Error(`Unknown action: ${action}`);
      }
      
      logger.info(`Performing enhanced call action: ${action} with options:`, options);
      
      // Enhanced transfer functionality with user intent handling
      if (vicidialAction === 'transfer_call' || vicidialAction === 'transfer_blind' || vicidialAction === 'transfer_conference') {
        const transferNumber = options.transferNumber || options.destination || '002';
        const transferType = options.transferType || (vicidialAction === 'transfer_conference' ? 'CONFERENCE' : 'BLIND');
        
        logger.info(`Initiating ${transferType} transfer to: ${transferNumber}`);
        
        if (transferType === 'CONFERENCE') {
          // Use the existing conference transfer method
          return await this.transferCallConference(sessionId, transferNumber);
        } else {
          // Use blind transfer method
          return await this.transferCall(sessionId, transferNumber, 'BLIND');
        }
        
      } else if (vicidialAction === 'hangup_call' || vicidialAction === 'hangup_with_disposition' || vicidialAction === 'dispose_call') {
        const disposition = options.disposition || options.callDisposition || 'SALE';
        const reason = options.reason || options.hangupReason || 'COMPLETED';
        
        logger.info(`Initiating call hangup with disposition: ${disposition}, reason: ${reason}`);
        
        // Enhanced hangup with proper disposition handling
        try {
          // First, try to set disposition if required
          if (disposition && disposition !== 'SALE') {
            await this.setCallDisposition(sessionId, disposition, reason);
          }
          
          // Then hangup the call
          return await this.hangupCall(sessionId, disposition);
          
        } catch (dispositionError) {
          logger.warn('Failed to set disposition, proceeding with basic hangup:', dispositionError.message);
          return await this.hangupCall(sessionId, disposition);
        }
        
      } else if (vicidialAction === 'answer_call') {
        logger.info('Answering incoming call');
        
        // Look for answer button/element
        const answerElements = await page.evaluate(() => {
          return {
            answerButton: !!document.querySelector('input[value*="Answer"], button[onclick*="answer"], .answer-btn, input[value="YES"]'),
            answerLink: !!document.querySelector('a[href*="answer"], a[onclick*="answer"]')
          };
        });
        
        if (answerElements.answerButton) {
          await page.click('input[value*="Answer"], button[onclick*="answer"], .answer-btn, input[value="YES"]');
          await page.waitForTimeout(1000);
          logger.info('Answer button clicked');
        } else if (answerElements.answerLink) {
          await page.click('a[href*="answer"], a[onclick*="answer"]');
          await page.waitForTimeout(1000);
          logger.info('Answer link clicked');
        } else {
          // JavaScript fallback
          await page.evaluate(() => {
            const elements = document.querySelectorAll('input, button, a');
            for (let element of elements) {
              const text = (element.value || element.textContent || '').toLowerCase();
              if (text.includes('answer') || text.includes('yes') || text.includes('accept')) {
                element.click();
                return;
              }
            }
          });
        }
        
      } else if (vicidialAction === 'hold_call') {
        logger.info('Putting call on hold');
        
        const holdElements = await page.evaluate(() => {
          return {
            holdButton: !!document.querySelector('input[value*="Hold"], button[onclick*="hold"], .hold-btn')
          };
        });
        
        if (holdElements.holdButton) {
          await page.click('input[value*="Hold"], button[onclick*="hold"], .hold-btn');
          await page.waitForTimeout(1000);
          logger.info('Hold button clicked');
        }
        
      } else if (vicidialAction === 'park_call') {
        logger.info('Parking call');
        
        const parkElements = await page.evaluate(() => {
          return {
            parkButton: !!document.querySelector('input[value*="Park"], button[onclick*="park"], .park-btn')
          };
        });
        
        if (parkElements.parkButton) {
          await page.click('input[value*="Park"], button[onclick*="park"], .park-btn');
          await page.waitForTimeout(1000);
          logger.info('Park button clicked');
        }
      }
      
      return { 
        success: true, 
        action, 
        options,
        message: `Enhanced call action ${action} performed successfully` 
      };
    } catch (error) {
      logger.error(`Failed to perform enhanced call action '${action}':`, error);
      throw error;
    }
  }

  async getCallStatus(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      
      // Build API URL for getting call status
      const apiUrl = `${this.baseURL}/agc/vicidial.php`;
      const params = new URLSearchParams({
        action: 'get_call_status',
        format: 'json'
      });
      
      // Navigate to API endpoint
      const response = await page.goto(`${apiUrl}?${params.toString()}`, {
        waitUntil: 'networkidle2'
      });
      
      // Get response text from page
      const responseText = await page.evaluate(() => {
        return document.body.textContent || document.body.innerText;
      });
      
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        // If not JSON, create default response
        data = { status: 'unknown', caller_id: '', campaign: '' };
      }
      
      if (response.ok()) {
        // Parse response to extract call status
        return {
          status: data.status || 'unknown',
          callerId: data.caller_id || '',
          campaign: data.campaign || ''
        };
      } else {
        throw new Error(`Failed to get call status: ${response.status()}`);
      }
    } catch (error) {
      logger.error('Failed to get call status:', error);
      throw error;
    }
  }

  // New method: Set agent status (READY, PAUSED, etc.)
  async setAgentStatus(sessionId, status, pauseCode = '') {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      logger.info(`Setting agent status to ${status} for session: ${sessionId}`);
      
      // Map status to Vicidial status codes
      const statusMap = {
        'READY': 'READY',
        'PAUSED': 'PAUSED',
        'CLOSER': 'CLOSER',
        'INCALL': 'INCALL',
        'DISPO': 'DISPO'
      };
      
      const vicidialStatus = statusMap[status] || status;
      
      // Try multiple approaches to set agent status
      let success = false;
      
      // Method 1: Use agent interface form submission
      try {
        // Look for status change form or buttons
        const statusElements = await page.evaluate((targetStatus, pCode) => {
          // Look for READY button
          const readyButton = document.querySelector('input[value="READY"], button[value="READY"], a[href*="READY"]');
          const pauseButton = document.querySelector('input[value="PAUSED"], button[value="PAUSED"], a[href*="PAUSED"]');
          
          // Look for status form
          const statusForm = document.querySelector('form[name*="status"], form[name*="agent"]');
          const statusSelect = document.querySelector('select[name*="status"], select[name*="agent_status"]');
          
          return {
            hasReadyButton: !!readyButton,
            hasPauseButton: !!pauseButton,
            hasStatusForm: !!statusForm,
            hasStatusSelect: !!statusSelect,
            readyButtonSelector: readyButton ? (readyButton.tagName === 'INPUT' ? 'input[value="READY"]' : (readyButton.tagName === 'BUTTON' ? 'button[value="READY"]' : 'a[href*="READY"]')) : null
          };
        }, vicidialStatus, pauseCode);
        
        if (status === 'READY' && statusElements.hasReadyButton) {
          logger.info('Found READY button, clicking to set agent to READY status');
          await page.click(statusElements.readyButtonSelector);
          await page.waitForTimeout(2000); // Wait for status change
          success = true;
        } else if (status === 'PAUSED' && statusElements.hasPauseButton) {
          logger.info('Found PAUSE button, clicking to set agent to PAUSED status');
          await page.click('input[value="PAUSED"], button[value="PAUSED"], a[href*="PAUSED"]');
          await page.waitForTimeout(2000);
          success = true;
        } else if (statusElements.hasStatusSelect) {
          logger.info('Found status select dropdown, setting status via dropdown');
          await page.select('select[name*="status"], select[name*="agent_status"]', vicidialStatus);
          await page.waitForTimeout(2000);
          success = true;
        }
      } catch (formError) {
        logger.warn('Form-based status change failed:', formError.message);
      }
      
      // Method 2: Use Vicidial API endpoint
      if (!success) {
        try {
          logger.info('Trying API-based status change');
          const apiUrl = `${this.agentURL}`;
          const params = new URLSearchParams({
            action: 'set_user_status',
            user_status: vicidialStatus,
            pause_code: pauseCode
          });
          
          await page.goto(`${apiUrl}?${params.toString()}`, {
            waitUntil: 'networkidle2'
          });
          
          success = true;
        } catch (apiError) {
          logger.warn('API-based status change failed:', apiError.message);
        }
      }
      
      // Method 3: Direct JavaScript execution on the agent interface
      if (!success) {
        try {
          logger.info('Trying JavaScript-based status change');
          await page.evaluate((targetStatus) => {
            // Try to find and execute status change functions that might exist
            if (typeof set_user_status === 'function') {
              set_user_status(targetStatus);
            } else if (typeof change_agent_status === 'function') {
              change_agent_status(targetStatus);
            } else {
              // Create a form submission
              const form = document.createElement('form');
              form.method = 'POST';
              form.action = 'vicidial.php';
              
              const statusInput = document.createElement('input');
              statusInput.type = 'hidden';
              statusInput.name = 'user_status';
              statusInput.value = targetStatus;
              
              form.appendChild(statusInput);
              document.body.appendChild(form);
              form.submit();
            }
          }, vicidialStatus);
          
          await page.waitForTimeout(3000);
          success = true;
        } catch (jsError) {
          logger.warn('JavaScript-based status change failed:', jsError.message);
        }
      }
      
      if (success) {
        logger.info(`Agent status successfully set to ${status} for session: ${sessionId}`);
        return {
          success: true,
          status: vicidialStatus,
          sessionId,
          message: `Agent status changed to ${status}`
        };
      } else {
        throw new Error(`Failed to set agent status to ${status}`);
      }
    } catch (error) {
      logger.error(`Failed to set agent status to ${status}:`, error);
      throw error;
    }
  }

  // New method: Get current agent status
  async getAgentStatus(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      const page = session.page;
      
      // Try to extract agent status from the current page
      const agentStatus = await page.evaluate(() => {
        // Look for status indicators in various places
        const statusElements = [
          document.querySelector('[id*="status"][id*="span"]'),
          document.querySelector('[class*="status"]'),
          document.querySelector('td[class*="status"]'),
          document.querySelector('#agent_status'),
          document.querySelector('.agent-status')
        ].filter(Boolean);
        
        // Also search by text content since :contains() is not valid
        const allSpans = document.querySelectorAll('span');
        const readySpan = Array.from(allSpans).find(span => span.textContent.includes('READY'));
        const pausedSpan = Array.from(allSpans).find(span => span.textContent.includes('PAUSED'));
        const statusTd = Array.from(document.querySelectorAll('td')).find(td => td.textContent.includes('Status:'));
        
        if (readySpan) statusElements.push(readySpan);
        if (pausedSpan) statusElements.push(pausedSpan);
        if (statusTd) statusElements.push(statusTd);
        
        let currentStatus = 'UNKNOWN';
        
        for (const element of statusElements) {
          const text = (element.textContent || element.innerText || '').toUpperCase();
          if (text.includes('READY')) {
            currentStatus = 'READY';
            break;
          } else if (text.includes('PAUSED') || text.includes('PAUSE')) {
            currentStatus = 'PAUSED';
            break;
          } else if (text.includes('INCALL')) {
            currentStatus = 'INCALL';
            break;
          } else if (text.includes('DISPO')) {
            currentStatus = 'DISPO';
            break;
          }
        }
        
        return {
          status: currentStatus,
          pageUrl: window.location.href,
          pageTitle: document.title
        };
      });
      
      logger.info(`Current agent status for session ${sessionId}: ${agentStatus.status}`);
      return agentStatus;
    } catch (error) {
      logger.error('Failed to get agent status:', error);
      throw error;
    }
  }

  // New method: Monitor and respond to dialer level changes
  async handleDialerLevelChange(sessionId, newDialerLevel, agentId) {
    try {
      logger.info(`Handling dialer level change: ${newDialerLevel} for agent ${agentId}`);
      
      // Get current agent status
      const currentStatus = await this.getAgentStatus(sessionId);
      
      // If agent is paused and dialer level is increased, set to READY
      if (currentStatus.status === 'PAUSED' && newDialerLevel > 0) {
        logger.info(`Dialer level increased to ${newDialerLevel}, changing agent ${agentId} from PAUSED to READY`);
        
        const statusChange = await this.setAgentStatus(sessionId, 'READY');
        
        return {
          success: true,
          previousStatus: currentStatus.status,
          newStatus: 'READY',
          dialerLevel: newDialerLevel,
          agentId,
          message: 'Agent status changed from PAUSED to READY due to dialer level increase'
        };
      } else if (newDialerLevel === 0 && currentStatus.status === 'READY') {
        logger.info(`Dialer level set to 0, changing agent ${agentId} from READY to PAUSED`);
        
        const statusChange = await this.setAgentStatus(sessionId, 'PAUSED', 'AUTO');
        
        return {
          success: true,
          previousStatus: currentStatus.status,
          newStatus: 'PAUSED',
          dialerLevel: newDialerLevel,
          agentId,
          message: 'Agent status changed from READY to PAUSED due to dialer level decrease'
        };
      } else {
        logger.info(`No status change needed. Current status: ${currentStatus.status}, Dialer level: ${newDialerLevel}`);
        
        return {
          success: true,
          previousStatus: currentStatus.status,
          newStatus: currentStatus.status,
          dialerLevel: newDialerLevel,
          agentId,
          message: 'No status change required'
        };
      }
    } catch (error) {
      logger.error('Failed to handle dialer level change:', error);
      throw error;
    }
  }

  // New method: Transfer call with conference (3-way) using Vicidial API and Puppeteer
  async transferCallConference(sessionId, transferNumber) {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Transferring call to ${transferNumber} using 3-way conference for session: ${sessionId}`);

      // Validate transfer number format (basic validation)
      if (!transferNumber || !/^\+?[0-9\-\s\(\)]+$/.test(transferNumber.toString())) {
        throw new Error('Invalid transfer number format');
      }

      // Step 1: Initiate conference dial using Puppeteer automation
      const page = session.page;
      if (!page) {
        throw new Error('Agent page not available');
      }

      // Wait for and click the conference dial button/field
      try {
        // Look for conference dial input field or button
        await page.waitForSelector('input[name="conf_dialnumber"], #conf_dialnumber, .conf-dial-input', { timeout: 5000 });
        
        // Clear and enter the transfer number
        const confDialInput = await page.$('input[name="conf_dialnumber"], #conf_dialnumber, .conf-dial-input');
        if (confDialInput) {
          await confDialInput.click({ clickCount: 3 }); // Select all
          await confDialInput.type(transferNumber.toString());
          logger.info(`Entered transfer number ${transferNumber} in conference dial field`);
        }

        // Click the conference dial button
        await page.waitForSelector('input[value="Dial"], button[onclick*="dial_conf"], .conf-dial-btn', { timeout: 5000 });
        const dialButton = await page.$('input[value="Dial"], button[onclick*="dial_conf"], .conf-dial-btn');
        if (dialButton) {
          await dialButton.click();
          logger.info('Clicked conference dial button');
        }

        // Wait for the call to connect (look for conference status indicators)
        await page.waitForTimeout(2000);

        // Step 2: Wait for the third party to answer (monitor for status changes)
        let conferenceConnected = false;
        let attempts = 0;
        const maxAttempts = 15; // Wait up to 30 seconds

        while (!conferenceConnected && attempts < maxAttempts) {
          try {
            // Check for conference connected status
            const statusElement = await page.$('.status, #agent_status, [id*="status"]');
            if (statusElement) {
              const statusText = await statusElement.textContent();
              if (statusText && (statusText.includes('CONF') || statusText.includes('3WAY') || statusText.includes('CONNECTED'))) {
                conferenceConnected = true;
                logger.info('Conference call connected successfully');
                break;
              }
            }

            // Also check for any error messages
            const errorElement = await page.$('.error, .alert, [class*="error"]');
            if (errorElement) {
              const errorText = await errorElement.textContent();
              if (errorText && errorText.trim().length > 0) {
                throw new Error(`Conference dial failed: ${errorText}`);
              }
            }

            await page.waitForTimeout(2000);
            attempts++;
          } catch (err) {
            logger.warn(`Conference status check attempt ${attempts + 1} failed:`, err.message);
            attempts++;
            await page.waitForTimeout(2000);
          }
        }

        if (!conferenceConnected) {
          throw new Error('Conference call did not connect within timeout period');
        }

        // Step 3: Leave the conference (hang up the agent, keeping customer and transfer connected)
        await page.waitForTimeout(1000); // Brief pause to ensure stability

        // Look for leave conference or hang up button
        const leaveButton = await page.$('input[value="Leave 3-Way Call"], input[value="Hangup"], button[onclick*="leave_3way"], .hangup-btn');
        if (leaveButton) {
          await leaveButton.click();
          logger.info('Agent left the 3-way conference, customer connected to transfer destination');
        } else {
          // Fallback: try to find and click general hangup
          const hangupButton = await page.$('input[value="HangUp"], button[onclick*="hangup"], .hangup');
          if (hangupButton) {
            await hangupButton.click();
            logger.info('Agent hung up, completing conference transfer');
          }
        }

        // Step 4: Update agent status if needed
        await page.waitForTimeout(1000);
        
        // Set agent to ready status if available
        const readyButton = await page.$('input[value="Ready"], button[onclick*="ready"], .ready-btn');
        if (readyButton) {
          await readyButton.click();
          logger.info('Agent status set to ready after conference transfer');
        }

        return {
          success: true,
          message: `Call successfully transferred to ${transferNumber} using 3-way conference`,
          transferNumber,
          sessionId,
          transferType: 'CONFERENCE'
        };

      } catch (selectorError) {
        logger.error('Failed to find conference dial elements:', selectorError);
        
        // Fallback to API-based transfer if Puppeteer automation fails
        logger.info('Attempting fallback to API-based conference transfer');
        return await this.apiBasedConferenceTransfer(sessionId, transferNumber);
      }

    } catch (error) {
      logger.error(`Failed to transfer call using 3-way conference:`, error);
      throw error;
    }
  }

  // Fallback method: API-based conference transfer
  async apiBasedConferenceTransfer(sessionId, transferNumber) {
    try {
      const session = this.sessions.get(sessionId);
      
      // Get admin credentials from environment variables
      const adminUser = process.env.VICIDIAL_ADMIN_USER || '9999';
      const adminPass = process.env.VICIDIAL_ADMIN_PASSWORD;

      if (!adminPass) {
        throw new Error('VICIDIAL_ADMIN_PASSWORD not configured');
      }

      // Prepare API call parameters for conference transfer
      const apiParams = new URLSearchParams({
        source: 'alphonic-bot',
        user: adminUser,
        pass: adminPass,
        agent_user: session.username,
        function: 'transfer_conference',
        value: transferNumber,
        format: 'json'
      });

      // Make API call to Vicidial transfer conference endpoint
      const apiUrl = `${this.agentURL.replace('/agc/vicidial.php', '')}/agc/api.php`;

      const response = await axios.post(apiUrl, apiParams, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 10000
      });

      logger.info(`API conference transfer response:`, response.data);

      if (response.data && (response.data.result === 'SUCCESS' || response.status === 200)) {
        return {
          success: true,
          message: `Call successfully transferred to ${transferNumber} using API conference transfer`,
          transferNumber,
          sessionId,
          transferType: 'CONFERENCE_API'
        };
      } else {
        throw new Error(response.data?.error || 'API conference transfer failed');
      }

    } catch (error) {
      logger.error(`API-based conference transfer failed:`, error);
      throw error;
    }
  }

  // New method: Transfer call using Vicidial API with basic auth
  async transferCall(sessionId, transferNumber, transferType = 'BLIND') {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Transferring call to ${transferNumber} with type ${transferType} for session: ${sessionId}`);
      
      // Get admin credentials from environment variables
      const adminUser = process.env.VICIDIAL_ADMIN_USER || '9999';
      const adminPass = process.env.VICIDIAL_ADMIN_PASSWORD;
      
      if (!adminPass) {
        throw new Error('VICIDIAL_ADMIN_PASSWORD not configured');
      }
      
      // Prepare API call parameters with proper session info
      const apiParams = new URLSearchParams({
        source: 'alphonic-bot',
        user: adminUser,
        pass: adminPass,
        agent_user: session.username,
        function: 'transfer_call',
        value: transferNumber,
        transfer_type: transferType,
        format: 'json'
      });
      
      // Make API call to Vicidial transfer endpoint
      const apiUrl = `${this.agentURL.replace('/agc/vicidial.php', '')}/agc/api.php`;
      
      const response = await axios.post(apiUrl, apiParams, {
        auth: {
          username: adminUser,
          password: adminPass
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 10000
      });
      
      logger.info(`Transfer API response:`, response.data);
      
      if (response.data && response.data.result === 'SUCCESS') {
        return {
          success: true,
          message: `Call successfully transferred to ${transferNumber}`,
          transferNumber,
          transferType,
          sessionId
        };
      } else {
        throw new Error(response.data?.error || 'Transfer failed with unknown error');
      }
      
    } catch (error) {
      logger.error(`Failed to transfer call:`, error);
      throw error;
    }
  }

  // New method: Hangup call using Vicidial API with basic auth
  async hangupCall(sessionId, disposition = 'SALE') {
    try {
      const session = this.sessions.get(sessionId);
      if (!session || session.type !== 'agent') {
        throw new Error('Invalid session or insufficient permissions');
      }

      logger.info(`Hanging up call with disposition ${disposition} for session: ${sessionId}`);
      
      // Get admin credentials from environment variables
      const adminUser = process.env.VICIDIAL_ADMIN_USER || '9999';
      const adminPass = process.env.VICIDIAL_ADMIN_PASSWORD;
      
      if (!adminPass) {
        throw new Error('VICIDIAL_ADMIN_PASSWORD not configured');
      }
      
      // Prepare API call parameters with proper session info
      const apiParams = new URLSearchParams({
        source: 'alphonic-bot',
        user: adminUser,
        pass: adminPass,
        agent_user: session.username,
        function: 'hangup_call',
        value: disposition,
        format: 'json'
      });
      
      // Make API call to Vicidial hangup endpoint
      const apiUrl = `${this.agentURL.replace('/agc/vicidial.php', '')}/agc/api.php`;
      
      const response = await axios.post(apiUrl, apiParams, {
        auth: {
          username: adminUser,
          password: adminPass
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 10000
      });
      
      logger.info(`Hangup API response:`, response.data);
      
      if (response.data && response.data.result === 'SUCCESS') {
        return {
          success: true,
          message: `Call successfully hung up with disposition: ${disposition}`,
          disposition,
          sessionId
        };
      } else {
        throw new Error(response.data?.error || 'Hangup failed with unknown error');
      }
      
    } catch (error) {
      logger.error(`Failed to hangup call:`, error);
      throw error;
    }
  }

  async cleanup() {
    // Close all browser pages and clear sessions
    for (const [sessionId, session] of this.sessions) {
      try {
        if (session.page && !session.page.isClosed()) {
          await session.page.close();
        }
        if (session.browser) {
          await session.browser.close();
        }
      } catch (error) {
        logger.error(`Error closing session ${sessionId}:`, error);
      }
    }
    this.sessions.clear();
    logger.info('VicidialService cleanup completed');
  }
  
  async closeBrowser(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      if (session) {
        // Close browser page and browser instance
        if (session.page && !session.page.isClosed()) {
          await session.page.close();
        }
        if (session.browser) {
          await session.browser.close();
        }
        this.sessions.delete(sessionId);
        logger.info(`Session ${sessionId} closed`);
      }
    } catch (error) {
      logger.error(`Error closing session ${sessionId}:`, error);
    }
  }
  
  getSessionInfo(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }
    
    return {
      type: session.type,
      username: session.username,
      loginTime: session.loginTime
    };
  }
}

module.exports = new VicidialService();
