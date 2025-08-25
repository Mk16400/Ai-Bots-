const botAssignmentService = require('./services/botAssignmentService');
const vicidialService = require('./services/vicidialService');
const logger = require('./utils/logger');

// Test script to verify bot assignment and agent activation
async function testBotAgentActivation() {
  console.log('=== Bot Agent Activation Test ===');
  
  try {
    // Step 1: Create a test admin session
    const adminSessionId = `test_admin_${Date.now()}`;
    console.log('Step 1: Logging in admin...');
    
    const adminLogin = await vicidialService.loginAdmin(adminSessionId, 
      process.env.VICIDIAL_ADMIN_USER, 
      process.env.VICIDIAL_ADMIN_PASSWORD
    );
    
    if (adminLogin.success) {
      console.log('✓ Admin login successful');
    } else {
      throw new Error('Admin login failed');
    }
    
    // Step 2: Assign bot to agent
    console.log('\nStep 2: Assigning bot to agent...');
    
    const assignmentResult = await botAssignmentService.assignBotToAgent(
      'test_bot_001',  // Replace with actual bot ID
      '8027',          // Replace with actual agent ID
      '001',           // Campaign ID
      adminSessionId,
      'hello123'       // Agent password
    );
    
    if (assignmentResult.success) {
      console.log('✓ Bot assignment successful');
      console.log('Assignment ID:', assignmentResult.assignmentId);
      console.log('Agent ID:', assignmentResult.agentId);
      console.log('Campaign ID:', assignmentResult.campaignId);
    } else {
      throw new Error('Bot assignment failed');
    }
    
    // Step 3: Wait a moment and check agent status
    console.log('\nStep 3: Checking agent status...');
    await new Promise(resolve => setTimeout(resolve, 3000)); // Wait 3 seconds
    
    // Get the agent session from the assignment
    const assignment = assignmentResult.assignment;
    if (assignment.agentLoginInfo && assignment.agentLoginInfo.sessionId) {
      const agentStatus = await vicidialService.getAgentStatus(assignment.agentLoginInfo.sessionId);
      console.log('Agent Status:', agentStatus.status);
      
      if (agentStatus.status === 'READY') {
        console.log('✓ Agent is READY - bot can receive calls');
      } else {
        console.log('⚠ Agent is NOT READY - bot is PAUSED');
        
        // Force agent to READY
        console.log('\nStep 4: Forcing agent to READY status...');
        const forceReadyResult = await botAssignmentService.forceAgentReady(
          assignmentResult.agentId, 
          assignment.agentLoginInfo.sessionId
        );
        
        if (forceReadyResult.success) {
          console.log('✓ Agent forced to READY successfully');
        } else {
          console.log('✗ Failed to force agent to READY');
        }
      }
    } else {
      console.log('⚠ No agent session found in assignment');
    }
    
    // Step 4: Display agent summary
    console.log('\nStep 4: Getting agents status summary...');
    const statusSummary = await botAssignmentService.getAgentsStatusSummary();
    console.log('Total Agents:', statusSummary.totalAgents);
    console.log('Total Assignments:', statusSummary.totalAssignments);
    console.log('Dialer Levels:', statusSummary.dialerLevels);
    
    console.log('\nAgent Statuses:');
    statusSummary.agentStatuses.forEach(agent => {
      console.log(`- Agent ${agent.agentId}: ${agent.currentStatus} (Campaign: ${agent.campaignId}, Bot: ${agent.botId})`);
      console.log(`  Should be READY: ${agent.shouldBeReady}, Status Correct: ${agent.statusCorrect}`);
    });
    
  } catch (error) {
    console.error('Test failed:', error.message);
    console.error('Full error:', error);
  } finally {
    // Cleanup
    console.log('\nCleaning up...');
    await vicidialService.cleanup();
    await botAssignmentService.cleanup();
    console.log('Test completed');
  }
}

// Helper function to test dialer level changes
async function testDialerLevelChange() {
  console.log('\n=== Dialer Level Change Test ===');
  
  try {
    const adminSessionId = `test_admin_dialer_${Date.now()}`;
    
    // Set dialer level to 0 (should pause all agents)
    console.log('Setting dialer level to 0...');
    const pauseResult = await botAssignmentService.setDialerLevel('001', 0, adminSessionId);
    console.log('Pause Result:', pauseResult);
    
    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Set dialer level to 2 (should activate all agents)
    console.log('\nSetting dialer level to 2...');
    const activateResult = await botAssignmentService.setDialerLevel('001', 2, adminSessionId);
    console.log('Activate Result:', activateResult);
    
    // Check status after changes
    const summary = await botAssignmentService.getAgentsStatusSummary();
    console.log('\nFinal Status Summary:');
    summary.agentStatuses.forEach(agent => {
      console.log(`- Agent ${agent.agentId}: ${agent.currentStatus} (Dialer Level: ${agent.dialerLevel})`);
    });
    
  } catch (error) {
    console.error('Dialer level test failed:', error.message);
  }
}

// Run the tests
if (require.main === module) {
  console.log('Starting Bot Agent Activation Tests...\n');
  
  testBotAgentActivation()
    .then(() => {
      console.log('\n=== Running Dialer Level Tests ===');
      return testDialerLevelChange();
    })
    .then(() => {
      console.log('\nAll tests completed');
      process.exit(0);
    })
    .catch(error => {
      console.error('Tests failed:', error);
      process.exit(1);
    });
}

module.exports = {
  testBotAgentActivation,
  testDialerLevelChange
};
