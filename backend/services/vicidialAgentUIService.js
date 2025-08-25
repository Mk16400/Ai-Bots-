const puppeteer = require('puppeteer');
const EventEmitter = require('events');
const logger = require('../utils/logger');
const botLogger = require('../utils/botLogger');

class VicidialAgentUIService extends EventEmitter {
  constructor() {
    super();
    this.browser = null;
    this.page = null;
    this.agentStatus = 'LOGGED_OUT';
    this.currentCall = null;
    this.isMonitoring = false;
    this.monitoringInterval = null;
    
    this.config = {
      agentUrl: process.env.VICIDIAL_AGENT_URL || 'http://138.201.82.40/vicidial/agent.php',
      agentId: process.env.SIP_BOT_ID || '8001',
      agentPassword: process.env.SIP_BOT_PASSWORD || 'hello123',
      campaign: process.env.BOT_CAMPAIGN || '001',
      headless: process.env.HEADLESS_BROWSER !== 'false' // Default to headless
    };
  }

  async startAgentUI() {
    try {
      logger.info('[AGENT-UI] Starting VICIdial Agent UI automation...');
      
      // Launch browser
      this.browser = await puppeteer.launch({
        headless: this.config.headless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-extensions',
          '--disable-web-security',
          '--allow-running-insecure-content',
          '--disable-features=VizDisplayCompositor'
        ],
        defaultViewport: {
          width: 1200,
          height: 800
        }
      });

      this.page = await this.browser.newPage();
      
      // Set user agent to avoid detection
      await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Enable request interception for debugging
      await this.page.setRequestInterception(true);
      this.page.on('request', (request) => {
        request.continue();
      });
      
      // Set up console and error handlers
      this.page.on('console', (msg) => {
        if (msg.type() === 'error') {
          logger.warn('[AGENT-UI-CONSOLE]', msg.text());
        }
      });
      
      this.page.on('pageerror', (error) => {
        logger.error('[AGENT-UI-PAGE-ERROR]', error.message);
      });
      
      // Navigate to agent login
      await this.loginAgent();
      
      // Start monitoring agent status
      this.startStatusMonitoring();
      
      logger.info('[AGENT-UI] VICIdial Agent UI started successfully');
      this.emit('agentUIReady');
      
      return true;
      
    } catch (error) {
      logger.error('[AGENT-UI] Failed to start Agent UI:', error);
      throw error;
    }
  }

  async loginAgent() {
    try {
      logger.info('[AGENT-UI] Logging in agent...');
      
      // Navigate to agent login page
      await this.page.goto(this.config.agentUrl, {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
      
      // Wait for login form
      await this.page.waitForSelector('#agent_login, input[name="user"]', { timeout: 10000 });
      
      // Fill login form
      const agentLoginSelector = await this.page.$('#agent_login, input[name="user"]');
      if (agentLoginSelector) {
        await agentLoginSelector.type(this.config.agentId);
      }
      
      const passwordSelector = await this.page.$('#agent_pass, input[name="pass"]');
      if (passwordSelector) {
        await passwordSelector.type(this.config.agentPassword);
      }
      
      // Select campaign if available
      const campaignSelector = await this.page.$('#campaign, select[name="campaign"]');
      if (campaignSelector) {
        await this.page.select('#campaign, select[name="campaign"]', this.config.campaign);
      }
      
      // Set phone login (use SIP extension)
      const phoneLoginSelector = await this.page.$('#phone_login, input[name="phone_login"]');
      if (phoneLoginSelector) {
        await phoneLoginSelector.clear();
        await phoneLoginSelector.type(this.config.agentId);
      }
      
      // Submit login form
      await Promise.all([
        this.page.waitForNavigation({ waitUntil: 'networkidle2' }),
        this.page.click('#login_submit, input[type="submit"], button[type="submit"]')
      ]);
      
      // Wait for agent interface to load
      await this.page.waitForTimeout(3000);
      
      // Check if logged in successfully
      const isLoggedIn = await this.checkLoginSuccess();
      
      if (isLoggedIn) {
        logger.info('[AGENT-UI] Agent logged in successfully');
        this.agentStatus = 'PAUSED';
        this.emit('agentLoggedIn', {
          agentId: this.config.agentId,
          campaign: this.config.campaign,
          timestamp: new Date()
        });
      } else {
        throw new Error('Agent login failed - could not verify login success');
      }
      
    } catch (error) {
      logger.error('[AGENT-UI] Agent login failed:', error);
      throw error;
    }
  }

  async checkLoginSuccess() {
    try {
      // Look for common VICIdial agent interface elements
      const indicators = [
        '#MainStatuSSpan',
        '.agent_status',
        '#agent_log_out',
        '#PauseCodeSelecter',
        'input[name="pause_code"]',
        '#resume_button'
      ];
      
      for (const selector of indicators) {
        try {
          await this.page.waitForSelector(selector, { timeout: 2000 });
          logger.info(`[AGENT-UI] Found login indicator: ${selector}`);
          return true;
        } catch (e) {
          // Continue to next indicator
        }
      }
      
      // Check page content for success indicators
      const pageContent = await this.page.content();
      const successIndicators = ['Agent Interface', 'PAUSED', 'READY', 'agent_status'];
      
      return successIndicators.some(indicator => 
        pageContent.toLowerCase().includes(indicator.toLowerCase())
      );
      
    } catch (error) {
      logger.error('[AGENT-UI] Error checking login success:', error);
      return false;
    }
  }

  startStatusMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    
    this.isMonitoring = true;
    logger.info('[AGENT-UI] Starting agent status monitoring...');
    
    // Set up status monitoring DOM observer
    this.page.evaluate(() => {
      // Create global status tracking
      window.__AGENT_STATUS__ = 'UNKNOWN';
      window.__CALL_STATUS__ = 'IDLE';
      window.__CALL_TIMER__ = '00:00:00';
      
      // Monitor main status span
      const statusElements = [
        document.querySelector('#MainStatuSSpan'),
        document.querySelector('.agent_status'),
        document.querySelector('#agent_status')
      ].filter(el => el);
      
      statusElements.forEach(element => {
        if (element) {
          const observer = new MutationObserver(() => {
            window.__AGENT_STATUS__ = element.textContent.trim();
          });
          observer.observe(element, { childList: true, subtree: true });
        }
      });
      
      // Monitor call timer for live call detection
      const timerElements = [
        document.querySelector('#SecondSDISP'),
        document.querySelector('.call_timer'),
        document.querySelector('#call_timer')
      ].filter(el => el);
      
      timerElements.forEach(element => {
        if (element) {
          const observer = new MutationObserver(() => {
            const timerText = element.textContent.trim();
            window.__CALL_TIMER__ = timerText;
            
            // Detect live call based on timer format (MM:SS or HH:MM:SS)
            if (timerText && timerText.match(/^\d{1,2}:\d{2}(:\d{2})?$/)) {
              const seconds = timerText.split(':').reduce((acc, time) => (60 * acc) + +time, 0);
              if (seconds > 0) {
                window.__CALL_STATUS__ = 'LIVE';
              }
            } else {
              window.__CALL_STATUS__ = 'IDLE';
            }
          });
          observer.observe(element, { childList: true, subtree: true });
        }
      });
    });
    
    // Regular status polling
    this.monitoringInterval = setInterval(async () => {
      try {
        await this.checkAgentStatus();
      } catch (error) {
        logger.error('[AGENT-UI] Status monitoring error:', error);
      }
    }, 1000); // Check every second
  }

  async checkAgentStatus() {
    if (!this.page || this.page.isClosed()) {
      return;
    }
    
    try {
      const statusData = await this.page.evaluate(() => {
        return {
          agentStatus: window.__AGENT_STATUS__ || 'UNKNOWN',
          callStatus: window.__CALL_STATUS__ || 'IDLE',
          callTimer: window.__CALL_TIMER__ || '00:00:00'
        };
      });
      
      // Check for status changes
      if (statusData.agentStatus !== this.agentStatus) {
        const previousStatus = this.agentStatus;
        this.agentStatus = statusData.agentStatus;
        
        logger.info(`[AGENT-UI] Agent status changed: ${previousStatus} → ${this.agentStatus}`);
        this.emit('statusChanged', {
          previousStatus,
          currentStatus: this.agentStatus,
          timestamp: new Date()
        });
      }
      
      // Check for live call
      if (statusData.callStatus === 'LIVE' && !this.currentCall) {
        this.currentCall = {
          startTime: new Date(),
          callId: `ui_call_${Date.now()}`,
          status: 'LIVE'
        };
        
        logger.info('[AGENT-UI] Live call detected - starting bot conversation');
        this.emit('liveCallStarted', {
          callInfo: this.currentCall,
          timer: statusData.callTimer,
          timestamp: new Date()
        });
      } else if (statusData.callStatus === 'IDLE' && this.currentCall) {
        const endedCall = this.currentCall;
        endedCall.endTime = new Date();
        endedCall.duration = endedCall.endTime - endedCall.startTime;
        
        logger.info('[AGENT-UI] Live call ended');
        this.emit('liveCallEnded', {
          callInfo: endedCall,
          timestamp: new Date()
        });
        
        this.currentCall = null;
      }
      
    } catch (error) {
      logger.warn('[AGENT-UI] Error checking agent status:', error);
    }
  }

  async setAgentReady() {
    try {
      logger.info('[AGENT-UI] Setting agent to READY status...');
      
      if (!this.page || this.page.isClosed()) {
        throw new Error('Page is not available');
      }
      
      // Try multiple methods to set agent ready
      const readyMethods = [
        // Method 1: Click Resume button
        async () => {
          const resumeButton = await this.page.$('#resume_button, input[value="RESUME"], button[name="resume"]');
          if (resumeButton) {
            await resumeButton.click();
            return 'resume_button';
          }
          return false;
        },
        
        // Method 2: Click READY button/link
        async () => {
          const readyButton = await this.page.$('input[value="READY"], button[value="READY"], a[onclick*="READY"]');
          if (readyButton) {
            await readyButton.click();
            return 'ready_button';
          }
          return false;
        },
        
        // Method 3: Execute JavaScript to set status
        async () => {
          const result = await this.page.evaluate(() => {
            // Try common VICIdial functions
            if (typeof SetStatus === 'function') {
              SetStatus('READY');
              return 'SetStatus';
            }
            if (typeof change_status === 'function') {
              change_status('READY');
              return 'change_status';
            }
            if (typeof agent_status_change === 'function') {
              agent_status_change('READY');
              return 'agent_status_change';
            }
            return false;
          });
          return result;
        }
      ];
      
      // Try each method until one succeeds
      for (const method of readyMethods) {
        try {
          const result = await method();
          if (result) {
            logger.info(`[AGENT-UI] Agent set to READY using method: ${result}`);
            
            // Wait for status change
            await this.page.waitForTimeout(2000);
            
            // Verify status changed
            const currentStatus = await this.getCurrentStatus();
            if (currentStatus === 'READY') {
              this.emit('agentReady', {
                method: result,
                timestamp: new Date()
              });
              return { success: true, method: result };
            }
          }
        } catch (methodError) {
          logger.warn(`[AGENT-UI] Ready method failed: ${methodError.message}`);
        }
      }
      
      throw new Error('All ready methods failed');
      
    } catch (error) {
      logger.error('[AGENT-UI] Failed to set agent ready:', error);
      return { success: false, error: error.message };
    }
  }

  async getCurrentStatus() {
    try {
      return await this.page.evaluate(() => {
        return window.__AGENT_STATUS__ || 'UNKNOWN';
      });
    } catch (error) {
      return 'UNKNOWN';
    }
  }

  async performTransfer(transferType = 'AGENT', targetExtension = null) {
    try {
      logger.info(`[AGENT-UI] Performing transfer: ${transferType} to ${targetExtension}`);
      
      if (!this.currentCall) {
        throw new Error('No active call to transfer');
      }
      
      // Click transfer button
      const transferButton = await this.page.$('#TransferConf, input[value="TRANSFER"], button[name="transfer"]');
      if (transferButton) {
        await transferButton.click();
        await this.page.waitForTimeout(1000);
      }
      
      // Select transfer type if needed
      if (transferType === 'AGENT') {
        const agentTransferRadio = await this.page.$('input[name="transfer_type"][value="AGENT"]');
        if (agentTransferRadio) {
          await agentTransferRadio.click();
        }
      }
      
      // Enter target extension
      if (targetExtension) {
        const extensionInput = await this.page.$('#transfer_number, input[name="extension"]');
        if (extensionInput) {
          await extensionInput.clear();
          await extensionInput.type(targetExtension.toString());
        }
      }
      
      // Click dial with customer
      const dialButton = await this.page.$('button[name="DIAL_WITH_CUSTOMER"], input[value="DIAL_WITH_CUSTOMER"]');
      if (dialButton) {
        await dialButton.click();
      }
      
      logger.info('[AGENT-UI] Transfer initiated');
      this.emit('transferInitiated', {
        transferType,
        targetExtension,
        callInfo: this.currentCall,
        timestamp: new Date()
      });
      
      return { success: true, transferType, targetExtension };
      
    } catch (error) {
      logger.error('[AGENT-UI] Transfer failed:', error);
      return { success: false, error: error.message };
    }
  }

  async hangupCall() {
    try {
      logger.info('[AGENT-UI] Hanging up call...');
      
      const hangupButton = await this.page.$('#hangup_button, input[value="HANGUP"], button[name="hangup"]');
      if (hangupButton) {
        await hangupButton.click();
        logger.info('[AGENT-UI] Hangup button clicked');
      }
      
      return { success: true };
      
    } catch (error) {
      logger.error('[AGENT-UI] Hangup failed:', error);
      return { success: false, error: error.message };
    }
  }

  async stopAgentUI() {
    try {
      logger.info('[AGENT-UI] Stopping VICIdial Agent UI...');
      
      // Stop monitoring
      this.isMonitoring = false;
      if (this.monitoringInterval) {
        clearInterval(this.monitoringInterval);
        this.monitoringInterval = null;
      }
      
      // Logout if possible
      try {
        if (this.page && !this.page.isClosed()) {
          const logoutButton = await this.page.$('#agent_log_out, input[value="LOGOUT"]');
          if (logoutButton) {
            await logoutButton.click();
            await this.page.waitForTimeout(2000);
          }
        }
      } catch (logoutError) {
        logger.warn('[AGENT-UI] Logout error:', logoutError.message);
      }
      
      // Close browser
      if (this.browser) {
        await this.browser.close();
        this.browser = null;
        this.page = null;
      }
      
      this.agentStatus = 'LOGGED_OUT';
      this.currentCall = null;
      
      logger.info('[AGENT-UI] VICIdial Agent UI stopped');
      
    } catch (error) {
      logger.error('[AGENT-UI] Error stopping Agent UI:', error);
      throw error;
    }
  }

  // Status methods
  getStatus() {
    return {
      agentStatus: this.agentStatus,
      currentCall: this.currentCall,
      isMonitoring: this.isMonitoring,
      browserRunning: this.browser !== null,
      pageActive: this.page && !this.page.isClosed()
    };
  }

  isReady() {
    return this.agentStatus === 'READY' && this.browser && this.page && !this.page.isClosed();
  }

  isLoggedIn() {
    return this.agentStatus !== 'LOGGED_OUT' && this.browser && this.page && !this.page.isClosed();
  }

  hasActiveCall() {
    return this.currentCall && this.currentCall.status === 'LIVE';
  }
}

module.exports = VicidialAgentUIService;
