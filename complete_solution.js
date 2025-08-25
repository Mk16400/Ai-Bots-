// Complete solution for agent login and status management
const vicidialService = require('./backend/services/vicidialService');
const vicidialApiService = require('./backend/services/vicidialApiService');

class AgentStatusManager {
    constructor() {
        this.activeSessions = new Map();
    }

    async loginAndActivateAgent(agentId, password = 'hello123', campaign = '001') {
        console.log('='.repeat(80));
        console.log(`COMPLETE AGENT LOGIN AND ACTIVATION: ${agentId}`);
        console.log('='.repeat(80));
        
        try {
            // Step 1: Login agent via Puppeteer
            console.log('\n1. Logging in agent via Puppeteer...');
            const sessionId = `agent_${agentId}_${Date.now()}`;
            
            const loginResult = await vicidialService.loginAgent(sessionId, agentId, password, campaign);
            
            if (!loginResult.success) {
                throw new Error(`Agent login failed: ${loginResult.error || 'Unknown error'}`);
            }
            
            console.log('✅ Agent login successful:', {
                agentId: loginResult.agentId,
                campaignId: loginResult.campaignId,
                sessionId: loginResult.sessionId,
                vicidialSessionId: loginResult.vicidialSessionId
            });
            
            // Store session info
            this.activeSessions.set(agentId, {
                sessionId: loginResult.sessionId,
                vicidialSessionId: loginResult.vicidialSessionId,
                agentId: loginResult.agentId,
                campaignId: loginResult.campaignId,
                loginTime: new Date()
            });
            
            // Step 2: Set agent status to READY via Puppeteer
            console.log('\n2. Setting agent status to READY via Puppeteer...');
            const puppeteerStatusResult = await vicidialService.setAgentStatus(sessionId, 'READY');
            
            if (puppeteerStatusResult.success) {
                console.log('✅ Agent status set to READY via Puppeteer');
            } else {
                console.log('⚠️  Puppeteer status change warning:', puppeteerStatusResult);
            }
            
            // Step 3: Verify status via API  
            console.log('\n3. Verifying agent status...');
            await this.sleep(3000); // Wait for status to propagate
            
            const statusCheck = await this.verifyAgentStatus(agentId);
            console.log('Agent status verification:', statusCheck);
            
            // Step 4: Force READY via API as backup
            console.log('\n4. Forcing READY status via API as backup...');
            const apiResult = await vicidialApiService.setAgentReady(agentId);
            
            if (apiResult.success) {
                console.log('✅ API backup call successful');
            } else {
                console.log('⚠️  API backup call warning:', apiResult);
            }
            
            // Step 5: Final verification
            console.log('\n5. Final verification...');
            await this.sleep(2000);
            
            const finalCheck = await this.checkAgentReadiness(sessionId);
            console.log('Final agent readiness check:', finalCheck);
            
            console.log('\n' + '='.repeat(80));
            console.log('AGENT ACTIVATION COMPLETED');
            console.log('='.repeat(80));
            
            return {
                success: true,
                agentId,
                sessionId: loginResult.sessionId,
                vicidialSessionId: loginResult.vicidialSessionId,
                campaign,
                status: finalCheck.isReady ? 'READY' : 'NEEDS_MANUAL_CHECK',
                loginTime: new Date()
            };
            
        } catch (error) {
            console.error('❌ Agent activation failed:', error.message);
            return {
                success: false,
                error: error.message,
                agentId
            };
        }
    }

    async verifyAgentStatus(agentId) {
        try {
            // Try multiple methods to verify status
            const results = {
                apiStatus: null,
                puppeteerStatus: null,
                summary: 'UNKNOWN'
            };
            
            // Method 1: API check
            try {
                const apiResult = await vicidialApiService.getAgentStatus(agentId);
                results.apiStatus = apiResult;
            } catch (error) {
                results.apiStatus = { error: error.message };
            }
            
            // Method 2: Puppeteer check (if session exists)
            const sessionInfo = this.activeSessions.get(agentId);
            if (sessionInfo) {
                try {
                    const puppeteerResult = await vicidialService.getAgentStatus(sessionInfo.sessionId);
                    results.puppeteerStatus = puppeteerResult;
                } catch (error) {
                    results.puppeteerStatus = { error: error.message };
                }
            }
            
            // Determine overall status
            if (results.apiStatus?.status === 'READY' || results.puppeteerStatus?.status === 'READY') {
                results.summary = 'READY';
            } else if (results.apiStatus?.status === 'PAUSED' || results.puppeteerStatus?.status === 'PAUSED') {
                results.summary = 'PAUSED';
            }
            
            return results;
            
        } catch (error) {
            return {
                error: error.message,
                summary: 'ERROR'
            };
        }
    }

    async checkAgentReadiness(sessionId) {
        try {
            // Use Puppeteer to check if agent is in ready state
            const session = vicidialService.sessions.get(sessionId);
            if (!session || !session.page) {
                return { isReady: false, error: 'No active session' };
            }
            
            const page = session.page;
            
            // Check page content for READY indicators
            const readinessCheck = await page.evaluate(() => {
                const pageText = document.body.innerText || document.body.textContent || '';
                const pageHTML = document.body.innerHTML || '';
                
                return {
                    hasReadyText: pageText.includes('READY'),
                    hasPausedText: pageText.includes('PAUSED'),
                    hasActiveText: pageText.includes('You are active'),
                    pageUrl: window.location.href,
                    statusIndicators: {
                        ready: pageText.toLowerCase().includes('ready'),
                        paused: pageText.toLowerCase().includes('paused'),
                        active: pageText.toLowerCase().includes('active'),
                        waiting: pageText.toLowerCase().includes('waiting')
                    }
                };
            });
            
            const isReady = readinessCheck.hasReadyText || 
                           readinessCheck.hasActiveText || 
                           (!readinessCheck.hasPausedText && readinessCheck.statusIndicators.active);
            
            return {
                isReady,
                details: readinessCheck,
                status: isReady ? 'READY' : 'NOT_READY'
            };
            
        } catch (error) {
            return {
                isReady: false,
                error: error.message,
                status: 'ERROR'
            };
        }
    }

    async cleanupSessions() {
        console.log('\nCleaning up agent sessions...');
        
        for (const [agentId, sessionInfo] of this.activeSessions) {
            try {
                await vicidialService.closeBrowser(sessionInfo.sessionId);
                console.log(`✅ Session cleaned up for agent ${agentId}`);
            } catch (error) {
                console.log(`⚠️  Cleanup warning for agent ${agentId}:`, error.message);
            }
        }
        
        this.activeSessions.clear();
        console.log('All sessions cleaned up');
    }

    async sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Test the complete solution
async function testCompleteSolution() {
    const manager = new AgentStatusManager();
    
    try {
        console.log('Starting complete agent activation test...\n');
        
        // Test with agent 8027
        const result = await manager.loginAndActivateAgent('8027', 'hello123', '001');
        
        if (result.success) {
            console.log('\n🎉 SUCCESS! Agent is now properly logged in and activated');
            console.log('Agent Details:', {
                agentId: result.agentId,
                status: result.status,
                campaign: result.campaign,
                sessionId: result.sessionId
            });
            
            // Keep session active for testing
            console.log('\nSession will remain active for 30 seconds for testing...');
            await manager.sleep(30000);
            
        } else {
            console.log('\n❌ FAILED! Agent activation unsuccessful');
            console.log('Error:', result.error);
        }
        
    } catch (error) {
        console.error('Test failed:', error);
    } finally {
        // Cleanup
        await manager.cleanupSessions();
    }
}

// Run the test
if (require.main === module) {
    testCompleteSolution().catch(console.error);
}

module.exports = AgentStatusManager;
