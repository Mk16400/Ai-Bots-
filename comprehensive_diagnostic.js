import axios from 'axios';
const vicidialApiService = require('./backend/services/vicidialApiService');
const vicidialService = require('./backend/services/vicidialService');
const botService = require('./backend/services/botService');
const logger = require('./backend/utils/logger');

class ComprehensiveDiagnostic {
    constructor() {
        this.issues = [];
        this.successes = [];
        this.testAgentId = '8027';
        this.testCampaign = '001';
        this.testBotConfig = {
            name: 'Diagnostic Test Bot',
            description: 'Bot for testing agent state issues',
            voice: 'en-US-Standard-A',
            script: 'Hello, this is a diagnostic test.',
            isActive: true
        };
    }

    log(message, data = null) {
        console.log(`[DIAGNOSTIC] ${message}`, data || '');
    }

    error(message, error = null) {
        console.error(`[DIAGNOSTIC ERROR] ${message}`, error || '');
        this.issues.push({ message, error: error ? error.message : null });
    }

    success(message, data = null) {
        console.log(`[DIAGNOSTIC SUCCESS] ${message}`);
        this.successes.push({ message, data });
    }

    async runAllTests() {
        this.log('Starting comprehensive diagnostic tests...');
        
        try {
            // Test 1: API Connectivity
            await this.testApiConnectivity();
            
            // Test 2: Agent Login Status  
            await this.testAgentLoginStatus();
            
            // Test 3: Agent State Management
            await this.testAgentStateManagement();
            
            // Test 4: Bot Creation and Assignment
            await this.testBotCreationAndAssignment();
            
            // Test 5: Direct Vicidial Interface
            await this.testDirectVicidialInterface();
            
            // Test 6: Multiple API Approaches
            await this.testMultipleApiApproaches();
            
            // Test 7: Session Management
            await this.testSessionManagement();
            
            // Test 8: Agent Status Verification
            await this.testAgentStatusVerification();
            
        } catch (error) {
            this.error('Critical error during diagnostic tests', error);
        }
        
        await this.generateReport();
    }

    async testApiConnectivity() {
        this.log('Testing API connectivity...');
        
        try {
            // Test Vicidial API version
            const versionTest = await vicidialApiService.testConnection();
            if (versionTest.success) {
                this.success('Vicidial API connection successful', versionTest.version);
            } else {
                this.error('Vicidial API connection failed', versionTest.error);
            }
            
            // Test direct HTTP request
            const directTest = await axios.get('https://allegientlead.dialerhosting.com/agc/api.php?function=version', {
                timeout: 10000
            });
            
            if (directTest.status === 200) {
                this.success('Direct HTTP request successful', directTest.data);
            } else {
                this.error('Direct HTTP request failed', directTest.status);
            }
            
        } catch (error) {
            this.error('API connectivity test failed', error);
        }
    }

    async testAgentLoginStatus() {
        this.log('Testing agent login status...');
        
        try {
            // Check if agent is logged in via Puppeteer
            const sessionId = `diagnostic_${Date.now()}`;
            
            // Try to login agent
            const loginResult = await vicidialService.loginAgent(sessionId, this.testAgentId, 'hello123', this.testCampaign);
            
            if (loginResult.success) {
                this.success('Agent login successful via Puppeteer', {
                    agentId: loginResult.agentId,
                    campaignId: loginResult.campaignId,
                    sessionId: loginResult.sessionId
                });
                
                // Test agent status via Puppeteer
                const agentStatus = await vicidialService.getAgentStatus(sessionId);
                this.log('Agent status via Puppeteer', agentStatus);
                
                // Clean up session
                setTimeout(() => {
                    vicidialService.closeBrowser(sessionId);
                }, 5000);
                
            } else {
                this.error('Agent login failed via Puppeteer', loginResult);
            }
            
        } catch (error) {
            this.error('Agent login status test failed', error);
        }
    }

    async testAgentStateManagement() {
        this.log('Testing agent state management...');
        
        try {
            // Test 1: Set agent to READY via API
            const resumeResult = await vicidialApiService.setAgentReady(this.testAgentId);
            if (resumeResult.success) {
                this.success('Agent set to READY via API', resumeResult.response);
            } else {
                this.error('Failed to set agent to READY via API', resumeResult.response);
            }
            
            // Wait 2 seconds for state change
            await this.sleep(2000);
            
            // Test 2: Check agent status via API
            const statusResult = await vicidialApiService.getAgentStatus(this.testAgentId);
            if (statusResult.success) {
                this.log('Agent status check result', statusResult.status);
                
                // Parse status for READY indicators
                const isReady = statusResult.status && 
                    (statusResult.status.includes('READY') || 
                     statusResult.status.includes('AVAILABLE') || 
                     !statusResult.status.includes('PAUSED'));
                
                if (isReady) {
                    this.success('Agent appears to be READY based on status');
                } else {
                    this.error('Agent does not appear to be READY', statusResult.status);
                }
            } else {
                this.error('Failed to get agent status via API', statusResult.error);
            }
            
            // Test 3: Force agent ready
            const forceResult = await vicidialApiService.forceAgentReady(this.testAgentId);
            if (forceResult.success) {
                this.success('Force agent ready successful', forceResult);
            } else {
                this.error('Force agent ready failed', forceResult);
            }
            
        } catch (error) {
            this.error('Agent state management test failed', error);
        }
    }

    async testBotCreationAndAssignment() {
        this.log('Testing bot creation and assignment...');
        
        try {
            // Create a test bot
            const bot = await botService.createBot(this.testBotConfig);
            if (bot && bot.id) {
                this.success('Test bot created successfully', bot.id);
                
                // Try to assign bot to agent via backend API
                const assignResponse = await axios.post('http://localhost:5000/api/quick-assign', {
                    botId: bot.id,
                    agentId: this.testAgentId,
                    campaignId: this.testCampaign
                });
                
                if (assignResponse.data.success) {
                    this.success('Bot assignment successful via backend API', assignResponse.data);
                } else {
                    this.error('Bot assignment failed via backend API', assignResponse.data);
                }
                
                // Clean up - delete test bot
                await botService.deleteBot(bot.id);
                this.log('Test bot cleaned up');
                
            } else {
                this.error('Failed to create test bot', bot);
            }
            
        } catch (error) {
            this.error('Bot creation and assignment test failed', error);
        }
    }

    async testDirectVicidialInterface() {
        this.log('Testing direct Vicidial interface...');
        
        try {
            // Test different API functions directly
            const functions = [
                { func: 'external_pause', value: 'RESUME' },
                { func: 'external_pause', value: 'PAUSE' },
                { func: 'external_pause', value: 'RESUME' }
            ];
            
            for (const test of functions) {
                const url = `https://allegientlead.dialerhosting.com/agc/api.php?source=DIAGNOSTIC&user=9999&pass=kljKDOOytr789&agent_user=${this.testAgentId}&function=${test.func}&value=${test.value}`;
                
                try {
                    const response = await axios.get(url, { timeout: 10000 });
                    this.log(`Direct API test ${test.func}(${test.value})`, response.data);
                    
                    if (response.data.includes('SUCCESS')) {
                        this.success(`Direct API ${test.func}(${test.value}) successful`);
                    } else {
                        this.error(`Direct API ${test.func}(${test.value}) failed`, response.data);
                    }
                } catch (error) {
                    this.error(`Direct API ${test.func}(${test.value}) request failed`, error);
                }
                
                await this.sleep(1000);
            }
            
        } catch (error) {
            this.error('Direct Vicidial interface test failed', error);
        }
    }

    async testMultipleApiApproaches() {
        this.log('Testing multiple API approaches...');
        
        try {
            // Approach 1: Using resumeAgent
            const resume1 = await vicidialApiService.resumeAgent(this.testAgentId);
            this.log('Resume approach 1', resume1);
            
            await this.sleep(2000);
            
            // Approach 2: Using setAgentReady  
            const resume2 = await vicidialApiService.setAgentReady(this.testAgentId);
            this.log('Resume approach 2', resume2);
            
            await this.sleep(2000);
            
            // Approach 3: Using forceAgentReady
            const resume3 = await vicidialApiService.forceAgentReady(this.testAgentId);
            this.log('Resume approach 3', resume3);
            
            // Check final status
            await this.sleep(2000);
            const finalStatus = await vicidialApiService.getAgentStatus(this.testAgentId);
            this.log('Final agent status after all approaches', finalStatus);
            
        } catch (error) {
            this.error('Multiple API approaches test failed', error);
        }
    }

    async testSessionManagement() {
        this.log('Testing session management...');
        
        try {
            // Test creating multiple sessions
            const sessionIds = [];
            
            for (let i = 0; i < 3; i++) {
                const sessionId = `test_session_${i}_${Date.now()}`;
                sessionIds.push(sessionId);
                
                try {
                    const loginResult = await vicidialService.loginAgent(
                        sessionId, 
                        this.testAgentId, 
                        'hello123', 
                        this.testCampaign
                    );
                    
                    if (loginResult.success) {
                        this.success(`Session ${i} created successfully`);
                        
                        // Try to set status via this session
                        const statusResult = await vicidialService.setAgentStatus(sessionId, 'READY');
                        this.log(`Session ${i} status change result`, statusResult);
                        
                    } else {
                        this.error(`Session ${i} creation failed`, loginResult);
                    }
                } catch (sessionError) {
                    this.error(`Session ${i} test failed`, sessionError);
                }
                
                await this.sleep(2000);
            }
            
            // Clean up sessions
            for (const sessionId of sessionIds) {
                try {
                    await vicidialService.closeBrowser(sessionId);
                } catch (error) {
                    // Ignore cleanup errors
                }
            }
            
        } catch (error) {
            this.error('Session management test failed', error);
        }
    }

    async testAgentStatusVerification() {
        this.log('Testing agent status verification...');
        
        try {
            // Test backend API endpoints
            const endpoints = [
                '/api/test-agent-ready/8027',
                '/api/force-agent-ready/8027',
                '/api/bot-activation-status'
            ];
            
            for (const endpoint of endpoints) {
                try {
                    const method = endpoint.includes('status') ? 'GET' : 'POST';
                    const response = await axios({
                        method,
                        url: `http://localhost:5000${endpoint}`,
                        timeout: 10000
                    });
                    
                    this.log(`Backend API ${endpoint}`, response.data);
                    
                    if (response.data.success) {
                        this.success(`Backend API ${endpoint} successful`);
                    } else {
                        this.error(`Backend API ${endpoint} failed`, response.data);
                    }
                } catch (error) {
                    this.error(`Backend API ${endpoint} request failed`, error);
                }
                
                await this.sleep(1000);
            }
            
        } catch (error) {
            this.error('Agent status verification test failed', error);
        }
    }

    async sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async generateReport() {
        this.log('='.repeat(80));
        this.log('COMPREHENSIVE DIAGNOSTIC REPORT');
        this.log('='.repeat(80));
        
        this.log(`Total Tests Run: ${this.successes.length + this.issues.length}`);
        this.log(`Successful: ${this.successes.length}`);
        this.log(`Issues Found: ${this.issues.length}`);
        
        if (this.successes.length > 0) {
            this.log('\nSUCCESSES:');
            this.successes.forEach((success, index) => {
                this.log(`${index + 1}. ${success.message}`);
            });
        }
        
        if (this.issues.length > 0) {
            this.log('\nISSUES:');
            this.issues.forEach((issue, index) => {
                this.log(`${index + 1}. ${issue.message}`);
                if (issue.error) {
                    this.log(`   Error: ${issue.error}`);
                }
            });
        }
        
        this.log('\nRECOMMENDATIONS:');
        
        if (this.issues.some(issue => issue.message.includes('API connection'))) {
            this.log('- Check network connectivity to Vicidial server');
            this.log('- Verify Vicidial API credentials and permissions');
        }
        
        if (this.issues.some(issue => issue.message.includes('agent login'))) {
            this.log('- Verify agent credentials in Vicidial');
            this.log('- Check if agent is already logged in elsewhere');
            this.log('- Verify campaign settings and permissions');
        }
        
        if (this.issues.some(issue => issue.message.includes('READY'))) {
            this.log('- Check Vicidial server logs for agent state change errors');
            this.log('- Verify agent permissions for status changes');
            this.log('- Check if there are any locks or restrictions on the agent');
        }
        
        this.log('='.repeat(80));
    }
}

// Run the diagnostic
(async () => {
    const diagnostic = new ComprehensiveDiagnostic();
    await diagnostic.runAllTests();
    process.exit(0);
})();
