const vicidialService = require('./services/vicidialService');
const VicidialApiService = require('./services/vicidialApiService');
const BotAssignmentService = require('./services/botAssignmentService');
const logger = require('./utils/logger');

// Test configuration
const testConfig = {
    agentId: '8027',
    agentPassword: 'agent123',
    campaign: '001',
    sessionId: `test_${Date.now()}`,
    botId: 'test_bot_001' // Test bot ID
};

async function runCompleteTest() {
    console.log('🚀 STARTING COMPLETE AGENT LOGIN AND STATUS TEST');
    console.log('================================================');
    
    // All services are already instantiated as singletons
    const vicidialApiService = VicidialApiService;
    const botAssignmentService = BotAssignmentService;
    
    try {
        // Step 1: Initialize admin session
        console.log('\n📋 Step 1: Initialize Admin Session');
        console.log('-----------------------------------');
        const adminResult = await vicidialService.loginAdmin(testConfig.sessionId);
        console.log('Admin login result:', adminResult.success ? '✅ Success' : '❌ Failed');
        
        if (!adminResult.success) {
            console.log('❌ Cannot proceed without admin login');
            return;
        }
        
        // Step 2: Get agents list to verify target agent exists
        console.log('\n📋 Step 2: Verify Target Agent');
        console.log('------------------------------');
        const agents = await vicidialService.getAgents(testConfig.sessionId);
        const targetAgent = agents.find(agent => agent.id === testConfig.agentId);
        
        if (!targetAgent) {
            console.log(`❌ Agent ${testConfig.agentId} not found`);
            return;
        }
        
        console.log('Target agent found:', {
            id: targetAgent.id,
            name: targetAgent.name,
            status: targetAgent.status
        });
        
        // Step 3: Perform automated agent login
        console.log('\n📋 Step 3: Automated Agent Login');
        console.log('---------------------------------');
        const loginResult = await vicidialService.loginAgent(
            testConfig.agentId,
            testConfig.agentPassword,
            testConfig.campaign,
            testConfig.sessionId
        );
        
        console.log('Agent login result:', loginResult.success ? '✅ Success' : '❌ Failed');
        
        if (loginResult.success) {
            console.log('✅ Agent successfully logged in');
        } else {
            console.log('❌ Agent login failed:', loginResult.error);
            return;
        }
        
        // Step 4: Wait and check initial status
        console.log('\n📋 Step 4: Check Initial Agent Status');
        console.log('-------------------------------------');
        await sleep(2000); // Wait 2 seconds
        
        const initialStatus = await vicidialService.getAgentStatus(testConfig.agentId);
        console.log('Initial agent status:', initialStatus);
        
        // Step 5: Test API status change to READY
        console.log('\n📋 Step 5: Set Agent to READY via API');
        console.log('-------------------------------------');
        
        const readyResult = await vicidialService.setAgentReady(testConfig.agentId);
        console.log('API Ready call result:', readyResult);
        
        // Step 6: Verify status change
        console.log('\n📋 Step 6: Verify Status Change');
        console.log('-------------------------------');
        await sleep(3000); // Wait 3 seconds for status to propagate
        
        const verifyStatus = await vicidialApiService.resumeAgent(testConfig.agentId);
        console.log('Status after API call:', verifyStatus);
        
        // Step 7: Test improved bot assignment flow
        console.log('\n📋 Step 7: Test Improved Bot Assignment Flow');
        console.log('---------------------------------------------');
        
        const assignmentResult = await botAssignmentService.assignBotToAgent(
            testConfig.botId, // Provide botId
            testConfig.agentId,
            testConfig.campaign,
            testConfig.sessionId
        );
        
        console.log('Bot assignment result:', assignmentResult.success ? '✅ Success' : '❌ Failed');
        if (assignmentResult.error) {
            console.log('Assignment error:', assignmentResult.error);
        }
        
        // Step 8: Final status check
        console.log('\n📋 Step 8: Final Status Check');
        console.log('-----------------------------');
        await sleep(2000);
        
        const finalStatus = await vicidialService.getAgentStatus(testConfig.agentId);
        console.log('Final agent status:', finalStatus);
        
        // Step 9: Test retry mechanism if needed
        if (finalStatus.status !== 'READY') {
            console.log('\n📋 Step 9: Testing Retry Mechanism');
            console.log('----------------------------------');
            
            const retryResult = await botAssignmentService.retryAgentStatusChange(
                testConfig.agentId,
                testConfig.sessionId
            );
            
            console.log('Retry result:', retryResult);
            
            // Final verification after retry
            await sleep(3000);
            const retryStatus = await vicidialService.getAgentStatus(testConfig.agentId);
            console.log('Status after retry:', retryStatus);
        }
        
        console.log('\n🎯 TEST SUMMARY');
        console.log('===============');
        console.log('✅ Admin login: Success');
        console.log(`✅ Agent ${testConfig.agentId} found: ${targetAgent.name}`);
        console.log(`${loginResult.success ? '✅' : '❌'} Agent login: ${loginResult.success ? 'Success' : 'Failed'}`);
        console.log(`${readyResult.success ? '✅' : '❌'} API Ready call: ${readyResult.success ? 'Success' : 'Failed'}`);
        console.log(`${verifyStatus.status === 'READY' ? '✅' : '❌'} Status verification: ${verifyStatus.status}`);
        console.log(`${assignmentResult.success ? '✅' : '❌'} Bot assignment: ${assignmentResult.success ? 'Success' : 'Failed'}`);
        console.log(`${finalStatus.status === 'READY' ? '✅' : '❌'} Final status: ${finalStatus.status}`);
        
    } catch (error) {
        console.error('❌ Test failed with error:', error.message);
        console.error('Stack trace:', error.stack);
    } finally {
        // Cleanup
        console.log('\n🧹 Cleanup');
        console.log('----------');
        try {
            const readyStatus = await vicidialApiService.resumeAgent(testConfig.agentId);
            console.log('Agent ready status:', readyStatus);

            await vicidialService.cleanup();
            console.log('✅ Cleanup completed');
        } catch (cleanupError) {
            console.log('⚠️ Cleanup had issues:', cleanupError.message);
        }
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Run the test
runCompleteTest()
    .then(() => {
        console.log('\n🏁 Test completed');
        process.exit(0);
    })
    .catch((error) => {
        console.error('💥 Test crashed:', error);
        process.exit(1);
    });
