const { initializeFirebase } = require('./config/firebase');
const botService = require('./services/botService');
const VicidialApiService = require('./services/vicidialApiService');
const BotAssignmentService = require('./services/botAssignmentService');
const vicidialService = require('./services/vicidialService');
const logger = require('./utils/logger');

// Initialize Firebase first
try {
    initializeFirebase();
    console.log('✅ Firebase initialized successfully');
} catch (error) {
    console.warn('⚠️ Firebase initialization failed:', error.message);
}

// Test configuration
const testConfig = {
    agentId: '8027',
    agentPassword: 'agent123',
    campaign: '001',
    sessionId: `complete_flow_${Date.now()}`,
    botName: 'Complete Flow Test Bot',
    testBotId: null
};

async function runCompleteFlowTest() {
    console.log('🚀 STARTING COMPLETE BOT FLOW TEST');
    console.log('==================================');
    console.log(`Test Session: ${testConfig.sessionId}`);
    console.log(`Agent: ${testConfig.agentId}`);
    console.log(`Campaign: ${testConfig.campaign}`);
    console.log('');
    
    const vicidialApiService = VicidialApiService;
    const botAssignmentService = BotAssignmentService;
    
    let testResults = {
        botCreation: { success: false },
        adminLogin: { success: false },
        agentVerification: { success: false },
        botAssignment: { success: false },
        agentLogin: { success: false },
        statusChange: { success: false },
        finalVerification: { success: false }
    };
    
    try {
        // Step 1: Create a test bot
        console.log('📋 Step 1: Create Test Bot');
        console.log('---------------------------');
        
        const testBot = {
            name: testConfig.botName,
            description: 'Comprehensive flow test bot',
            isActive: true,
            settings: {
                language: 'en',
                voice: 'alloy',
                responseStyle: 'professional',
                script: {
                    welcome: 'Hello! I am your virtual assistant. How can I help you today?',
                    responses: {
                        greeting: 'Thank you for calling. I\'m here to assist you.',
                        help: 'I can help you with your inquiry. Please tell me more.',
                        goodbye: 'Thank you for calling. Have a great day!'
                    }
                }
            },
            campaigns: [testConfig.campaign],
            createdBy: 'automated_test'
        };
        
        const createdBot = await botService.createBot(testBot);
        testConfig.testBotId = createdBot.id;
        testResults.botCreation = { success: true, botId: createdBot.id, name: createdBot.name };
        
        console.log('✅ Bot created successfully!');
        console.log('Bot ID:', createdBot.id);
        console.log('Bot Name:', createdBot.name);
        
        // Step 2: Admin login for Vicidial operations
        console.log('\n📋 Step 2: Admin Login to Vicidial');
        console.log('----------------------------------');
        
        try {
            const adminResult = await vicidialService.loginAdmin(testConfig.sessionId);
            testResults.adminLogin = { success: adminResult.success, sessionId: testConfig.sessionId };
            
            if (adminResult.success) {
                console.log('✅ Admin login successful');
            } else {
                console.log('❌ Admin login failed');
                throw new Error('Admin login failed');
            }
        } catch (adminError) {
            console.log('⚠️ Admin login failed, continuing with limited functionality:', adminError.message);
            testResults.adminLogin = { success: false, error: adminError.message };
        }
        
        // Step 3: Verify agent exists in Vicidial
        console.log('\n📋 Step 3: Verify Agent in Vicidial');
        console.log('-----------------------------------');
        
        try {
            if (testResults.adminLogin.success) {
                const agents = await vicidialService.getAgents(testConfig.sessionId);
                const targetAgent = agents.find(agent => agent.id === testConfig.agentId);
                
                if (targetAgent) {
                    testResults.agentVerification = { 
                        success: true, 
                        agent: {
                            id: targetAgent.id,
                            name: targetAgent.name,
                            status: targetAgent.status
                        }
                    };
                    console.log('✅ Agent found:', targetAgent.name);
                } else {
                    console.log('❌ Agent not found in Vicidial');
                    console.log('Available agents:', agents.map(a => a.id).join(', '));
                    testResults.agentVerification = { success: false, error: 'Agent not found' };
                }
            } else {
                console.log('⚠️ Skipping agent verification due to admin login failure');
                testResults.agentVerification = { success: false, error: 'Admin login failed' };
            }
        } catch (agentError) {
            console.log('❌ Agent verification failed:', agentError.message);
            testResults.agentVerification = { success: false, error: agentError.message };
        }
        
        // Step 4: Assign bot to agent with enhanced activation
        console.log('\n📋 Step 4: Assign Bot to Agent');
        console.log('------------------------------');
        
        try {
            const assignmentResult = await botAssignmentService.assignBotToAgent(
                testConfig.testBotId,
                testConfig.agentId,
                testConfig.campaign,
                testConfig.sessionId,
                testConfig.agentPassword
            );
            
            testResults.botAssignment = { 
                success: assignmentResult.success, 
                assignmentId: assignmentResult.assignmentId,
                details: assignmentResult
            };
            
            if (assignmentResult.success) {
                console.log('✅ Bot assignment successful!');
                console.log('Assignment ID:', assignmentResult.assignmentId);
                
                // Check if agent was automatically logged in
                if (assignmentResult.assignment && assignmentResult.assignment.agentLoginInfo) {
                    testResults.agentLogin = { 
                        success: true, 
                        loginInfo: assignmentResult.assignment.agentLoginInfo,
                        autoLogin: true
                    };
                    console.log('✅ Agent auto-login successful!');
                    console.log('Agent Session ID:', assignmentResult.assignment.agentLoginInfo.sessionId);
                } else {
                    console.log('⚠️ Agent auto-login may have failed or not been attempted');
                    testResults.agentLogin = { success: false, error: 'Auto-login not confirmed' };
                }
            } else {
                console.log('❌ Bot assignment failed');
                testResults.botAssignment = { success: false, error: 'Assignment failed' };
            }
        } catch (assignmentError) {
            console.log('❌ Bot assignment failed:', assignmentError.message);
            testResults.botAssignment = { success: false, error: assignmentError.message };
        }
        
        // Step 5: Verify agent status and attempt to set to READY
        console.log('\n📋 Step 5: Agent Status Verification & Change');
        console.log('--------------------------------------------');
        
        try {
            // Wait for assignment to stabilize
            console.log('Waiting 10 seconds for assignment to stabilize...');
            await sleep(10000);
            
            // Check current agent status via API
            const currentStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
            console.log('Current agent status via API:', currentStatus);
            
            // Attempt to set agent to READY
            const setReadyResult = await vicidialApiService.setAgentReady(testConfig.agentId);
            console.log('Set agent READY result:', setReadyResult);
            
            // Wait and verify status change
            await sleep(5000);
            const verifyStatus = await vicidialApiService.getAgentStatus(testConfig.agentId);
            console.log('Status after READY attempt:', verifyStatus);
            
            if (verifyStatus.success && verifyStatus.status === 'READY') {
                testResults.statusChange = { 
                    success: true, 
                    finalStatus: 'READY',
                    apiCallSuccess: setReadyResult.success
                };
                console.log('✅ Agent successfully set to READY!');
            } else {
                testResults.statusChange = { 
                    success: false, 
                    finalStatus: verifyStatus.status || 'UNKNOWN',
                    apiCallSuccess: setReadyResult.success,
                    error: `Agent status is ${verifyStatus.status}, not READY`
                };
                console.log(`❌ Agent status change failed - Status: ${verifyStatus.status}`);
                
                // Try alternative methods
                console.log('Trying alternative activation methods...');
                const forceResult = await vicidialApiService.forceAgentReady(testConfig.agentId);
                console.log('Force agent ready result:', forceResult);
                
                if (forceResult.success) {
                    await sleep(3000);
                    const finalCheck = await vicidialApiService.getAgentStatus(testConfig.agentId);
                    if (finalCheck.success && finalCheck.status === 'READY') {
                        testResults.statusChange.success = true;
                        testResults.statusChange.finalStatus = 'READY';
                        testResults.statusChange.method = 'force_ready';
                        console.log('✅ Agent set to READY via force method!');
                    }
                }
            }
        } catch (statusError) {
            console.log('❌ Status change failed:', statusError.message);
            testResults.statusChange = { success: false, error: statusError.message };
        }
        
        // Step 6: Final comprehensive verification
        console.log('\n📋 Step 6: Final System Verification');
        console.log('------------------------------------');
        
        try {
            // Get comprehensive status summary
            const statusSummary = await botAssignmentService.getAgentsStatusSummary();
            console.log('System status summary:', JSON.stringify(statusSummary, null, 2));
            
            // Check specific agent in the summary
            const agentStatus = statusSummary.agentStatuses.find(a => a.agentId === testConfig.agentId);
            if (agentStatus) {
                console.log('Final agent status from system:', agentStatus);
                testResults.finalVerification = {
                    success: agentStatus.currentStatus === 'READY',
                    agentStatus: agentStatus,
                    systemSummary: statusSummary
                };
                
                if (agentStatus.currentStatus === 'READY') {
                    console.log('✅ Final verification: Agent is READY and can receive calls!');
                } else {
                    console.log(`❌ Final verification: Agent is ${agentStatus.currentStatus}, not READY`);
                }
            } else {
                console.log('⚠️ Agent not found in system status summary');
                testResults.finalVerification = { success: false, error: 'Agent not in status summary' };
            }
        } catch (verificationError) {
            console.log('❌ Final verification failed:', verificationError.message);
            testResults.finalVerification = { success: false, error: verificationError.message };
        }
        
        // Step 7: Test bot operation readiness
        console.log('\n📋 Step 7: Bot Operation Readiness Check');
        console.log('----------------------------------------');
        
        try {
            // Verify bot is ready for operations
            const botInfo = await botService.getBot(testConfig.testBotId);
            console.log('Bot operational status:', {
                isActive: botInfo.isActive,
                assignedAgent: botInfo.assignedAgent,
                campaign: botInfo.campaign
            });
            
            // Check if TTS/STT services are ready
            const ttsService = require('./services/ttsService');
            await ttsService.initialize();
            console.log('✅ TTS service initialized');
            
            // Test voice generation
            const testMessage = "Hello, this is a test of the bot voice system.";
            const audioResult = await ttsService.generateSpeech(testMessage, {
                voice: botInfo.settings.voice || 'alloy'
            });
            
            if (audioResult) {
                console.log('✅ Voice generation test successful');
            } else {
                console.log('❌ Voice generation test failed');
            }
            
        } catch (operationError) {
            console.log('⚠️ Bot operation readiness check had issues:', operationError.message);
        }
        
    } catch (error) {
        console.error('❌ Complete flow test failed with error:', error.message);
        console.error('Stack trace:', error.stack);
    }
    
    // Final Summary Report
    console.log('\n🎯 COMPLETE FLOW TEST SUMMARY');
    console.log('==============================');
    
    const steps = [
        { name: 'Bot Creation', result: testResults.botCreation },
        { name: 'Admin Login', result: testResults.adminLogin },
        { name: 'Agent Verification', result: testResults.agentVerification },
        { name: 'Bot Assignment', result: testResults.botAssignment },
        { name: 'Agent Login', result: testResults.agentLogin },
        { name: 'Status Change to READY', result: testResults.statusChange },
        { name: 'Final Verification', result: testResults.finalVerification }
    ];
    
    let successCount = 0;
    steps.forEach((step, index) => {
        const status = step.result.success ? '✅' : '❌';
        const details = step.result.success ? 'Success' : (step.result.error || 'Failed');
        console.log(`${index + 1}. ${status} ${step.name}: ${details}`);
        if (step.result.success) successCount++;
    });
    
    console.log(`\nOverall Success Rate: ${successCount}/${steps.length} (${Math.round(successCount/steps.length*100)}%)`);
    
    if (testConfig.testBotId) {
        console.log(`\nTest Bot ID: ${testConfig.testBotId}`);
        console.log('You can now use this bot for further testing or delete it if no longer needed.');
    }
    
    // Key Recommendations
    console.log('\n💡 KEY FINDINGS & RECOMMENDATIONS');
    console.log('==================================');
    
    if (!testResults.statusChange.success) {
        console.log('❌ CRITICAL: Agent status change to READY failed');
        console.log('   - This means the bot will be assigned but cannot receive calls');
        console.log('   - Check Vicidial agent permissions and login status');
        console.log('   - Verify API credentials and agent password');
    }
    
    if (testResults.botAssignment.success && testResults.statusChange.success) {
        console.log('✅ SUCCESS: Complete bot assignment and activation working');
        console.log('   - Bot is created, assigned, and agent is READY');
        console.log('   - System is ready for live call handling');
    }
    
    if (!testResults.adminLogin.success) {
        console.log('⚠️ WARNING: Admin login failed');
        console.log('   - Some features may not work without admin access');
        console.log('   - Check VICIDIAL_ADMIN_URL and credentials');
    }
    
    return testResults;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the complete flow test
runCompleteFlowTest()
    .then((results) => {
        console.log('\n🏁 Complete Flow Test Finished');
        const overallSuccess = results.botCreation.success && 
                              results.botAssignment.success && 
                              results.statusChange.success;
        
        if (overallSuccess) {
            console.log('🎉 ALL CRITICAL COMPONENTS WORKING!');
            process.exit(0);
        } else {
            console.log('⚠️ Some critical components need attention');
            process.exit(1);
        }
    })
    .catch((error) => {
        console.error('💥 Complete flow test crashed:', error);
        process.exit(1);
    });
