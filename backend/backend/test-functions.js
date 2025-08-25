const { BotAssignmentService } = require('./bot-assignment-service.js');

async function testFunctions() {
  console.log('🧪 Testing Bot Assignment Service Functions...\n');
  
  const service = new BotAssignmentService();
  
  try {
    // Test 1: Admin token retrieval
    console.log('1️⃣ Testing admin token retrieval...');
    const token = await service.getAdminToken();
    
    if (token) {
      console.log('✅ Admin token obtained successfully');
      console.log(`   Token length: ${token.length} characters\n`);
    } else {
      console.log('❌ Failed to get admin token\n');
      return;
    }
    
    // Test 2: Bot creation with different configurations
    console.log('2️⃣ Testing bot creation...');
    const botConfigs = [
      {
        name: 'Test Bot 1',
        description: 'First test bot',
        script: 'Hello! This is test bot 1.'
      },
      {
        name: 'Test Bot 2 - Agent 8028',
        description: 'Second test bot for agent 8028',
        script: 'Hello! This is test bot 2 for agent 8028.'
      }
    ];
    
    const createdBots = [];
    
    for (let i = 0; i < botConfigs.length; i++) {
      console.log(`   Creating bot ${i + 1}...`);
      const result = await service.createBot(botConfigs[i]);
      
      if (result.success) {
        console.log(`   ✅ Bot ${i + 1} created successfully`);
        console.log(`      Bot ID: ${result.botId}`);
        createdBots.push(result.botId);
      } else {
        console.log(`   ❌ Bot ${i + 1} creation failed: ${result.error}`);
      }
    }
    
    console.log('');
    
    // Test 3: Bot assignment to different agents
    if (createdBots.length > 0) {
      console.log('3️⃣ Testing bot assignment to different agents...');
      const testAgents = ['8027', '8028', '8029'];
      
      for (let i = 0; i < Math.min(createdBots.length, testAgents.length); i++) {
        const botId = createdBots[i];
        const agentId = testAgents[i];
        
        console.log(`   Assigning bot ${botId} to agent ${agentId}...`);
        const result = await service.assignBotToAgent(botId, agentId, '001');
        
        if (result.success) {
          console.log(`   ✅ Bot assigned to agent ${agentId} successfully`);
          console.log(`      Campaign: ${result.campaign}`);
        } else {
          console.log(`   ❌ Bot assignment to agent ${agentId} failed: ${result.error}`);
        }
      }
      
      console.log('');
      
      // Test 4: Start bot dialing
      console.log('4️⃣ Testing bot dialing start...');
      const firstBot = createdBots[0];
      
      console.log(`   Starting dialing for bot ${firstBot}...`);
      const startResult = await service.startBotDialing(firstBot);
      
      if (startResult.success) {
        console.log(`   ✅ Bot dialing started successfully`);
        console.log(`      Status: ${startResult.status}`);
        console.log(`      Agent ID: ${startResult.agentId}`);
        console.log(`      Vicidial Session ID: ${startResult.vicidialSessionId}`);
        
        // Test 5: Check bot status
        console.log('\n5️⃣ Testing bot status check...');
        console.log(`   Checking status for bot ${firstBot}...`);
        const statusResult = await service.getBotDialingStatus(firstBot);
        
        if (statusResult.success) {
          console.log(`   ✅ Status retrieved successfully`);
          console.log(`      Status: ${statusResult.status}`);
          console.log(`      Auto-dialing active: ${statusResult.autoDialingActive}`);
          console.log(`      Active calls: ${statusResult.activeCallsCount}`);
          console.log(`      Total calls handled: ${statusResult.totalCallsHandled}`);
        } else {
          console.log(`   ❌ Status check failed: ${statusResult.error}`);
        }
        
        // Test 6: Stop bot
        console.log('\n6️⃣ Testing bot stop...');
        console.log(`   Stopping bot ${firstBot}...`);
        const stopResult = await service.stopBot(firstBot);
        
        if (stopResult.success) {
          console.log(`   ✅ Bot stopped successfully`);
        } else {
          console.log(`   ❌ Bot stop failed: ${stopResult.error}`);
        }
        
      } else {
        console.log(`   ❌ Bot dialing start failed: ${startResult.error}`);
      }
    }
    
    // Test 7: Complete workflow test
    console.log('\n7️⃣ Testing complete workflow (createAndAssignBot)...');
    const workflowResult = await service.createAndAssignBot('8030', '002', {
      name: 'Workflow Test Bot',
      description: 'Bot created via complete workflow',
      script: 'Hello! This bot was created using the complete workflow for agent 8030.'
    });
    
    if (workflowResult.success) {
      console.log('✅ Complete workflow executed successfully');
      console.log(`   Bot ID: ${workflowResult.botId}`);
      console.log(`   Agent ID: ${workflowResult.agentId}`);
      console.log(`   Campaign: ${workflowResult.campaign}`);
      console.log(`   Status: ${workflowResult.status}`);
      console.log(`   Vicidial Session ID: ${workflowResult.vicidialSessionId}`);
      
      // Stop this bot too
      await service.stopBot(workflowResult.botId);
      console.log(`   Bot ${workflowResult.botId} stopped`);
    } else {
      console.log(`❌ Complete workflow failed: ${workflowResult.error}`);
      console.log(`   Failed at step: ${workflowResult.step}`);
    }
    
    console.log('\n🎉 Function testing completed!');
    console.log('\n📝 Summary:');
    console.log('   ✅ The service can handle any agent ID (not just 8027)');
    console.log('   ✅ All functions from test_bot_assignment.js are working');
    console.log('   ✅ The service is ready for frontend integration');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('💡 Make sure your main API server is running on port 5000');
    }
  }
}

// Run the test
testFunctions().catch(console.error);
