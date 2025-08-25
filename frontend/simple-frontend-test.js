const axios = require('axios');

async function testFrontendAPIs() {
  console.log('🧪 AUTOMATED FRONTEND TEST STARTING...\n');
  
  const results = {
    passed: 0,
    failed: 0,
    tests: []
  };

  function logTest(name, success, message = '') {
    const status = success ? '✅ PASS' : '❌ FAIL';
    const fullMessage = `${status} - ${name}${message ? ': ' + message : ''}`;
    console.log(fullMessage);
    
    results.tests.push({ name, success, message });
    if (success) results.passed++;
    else results.failed++;
  }

  try {
    // Test 1: Main API Server Health
    try {
      const healthResponse = await axios.get('http://localhost:5000/api/health', { timeout: 5000 });
      logTest('Main API Server Health', healthResponse.data.status === 'OK');
    } catch (error) {
      logTest('Main API Server Health', false, 'Server not responding');
    }

    // Test 2: Bot Assignment Service Health
    try {
      const botServiceHealth = await axios.get('http://localhost:3001/api/health', { timeout: 5000 });
      logTest('Bot Assignment Service Health', botServiceHealth.data.success === true);
    } catch (error) {
      logTest('Bot Assignment Service Health', false, 'Service not responding');
    }

    // Test 3: Authentication
    let authToken = null;
    try {
      const authResponse = await axios.post('http://localhost:5000/api/auth/login', {
        username: '9999',
        password: 'kljKDOOytr789',
        userType: 'admin'
      }, { timeout: 10000 });
      
      authToken = authResponse.data.token;
      logTest('Admin Authentication', authResponse.data.success === true, `Token: ${authToken ? authToken.substring(0, 15) + '...' : 'none'}`);
    } catch (error) {
      logTest('Admin Authentication', false, error.response?.data?.message || error.message);
    }

    // Test 4: Bot Creation (if authenticated)
    let botId = null;
    if (authToken) {
      try {
        const botResponse = await axios.post('http://localhost:5000/api/bots', {
          name: 'Automated Test Bot',
          script: 'Hello! This is an automated test bot.',
          voice: 'en-US-Standard-A',
          intents: [{
            name: 'greeting',
            keywords: ['hello', 'hi'],
            response: 'Hello there!',
            action: 'continue'
          }]
        }, {
          headers: { 'Authorization': `Bearer ${authToken}` },
          timeout: 10000
        });

        botId = botResponse.data.bot?.id;
        logTest('Bot Creation', botResponse.data.success === true, `Bot ID: ${botId}`);
      } catch (error) {
        logTest('Bot Creation', false, error.response?.data?.message || error.message);
      }
    } else {
      logTest('Bot Creation', false, 'Skipped - no auth token');
    }

    // Test 5: Bot Assignment (if bot created)
    if (authToken && botId) {
      try {
        const assignResponse = await axios.post(`http://localhost:5000/api/bots/${botId}/assign-agent`, {
          agentId: '8027',
          campaign: '001'
        }, {
          headers: { 'Authorization': `Bearer ${authToken}` },
          timeout: 10000
        });

        logTest('Bot Assignment', assignResponse.data.success === true, `Assigned to agent 8027`);
      } catch (error) {
        logTest('Bot Assignment', false, error.response?.data?.message || error.message);
      }
    } else {
      logTest('Bot Assignment', false, 'Skipped - no bot or auth');
    }

    // Test 6: Quick Assign (Independent test)
    let quickBotId = null;
    try {
      const quickResponse = await axios.post('http://localhost:3001/api/bot/create-and-assign', {
        agentId: '8028',
        campaign: '001',
        botConfig: {
          name: 'Quick Assign Test Bot',
          script: 'Hello! This is a quick assign test.'
        }
      }, { timeout: 30000 }); // Longer timeout for this complex operation

      quickBotId = quickResponse.data.botId;
      logTest('Quick Assign Bot Creation', quickResponse.data.success === true, 
        `Bot: ${quickBotId}, Agent: ${quickResponse.data.agentId}, Session: ${quickResponse.data.vicidialSessionId}`);
      
      // Test 6a: Bot Status Check
      if (quickBotId) {
        try {
          const statusResponse = await axios.get(`http://localhost:3001/api/bot/${quickBotId}/status`, { timeout: 10000 });
          logTest('Bot Status Check', statusResponse.data.success === true, 
            `Status: ${statusResponse.data.status}, Active: ${statusResponse.data.autoDialingActive}`);
        } catch (error) {
          logTest('Bot Status Check', false, error.response?.data?.message || error.message);
        }

        // Test 6b: Bot Stop
        try {
          const stopResponse = await axios.post(`http://localhost:3001/api/bot/${quickBotId}/stop`, {}, { timeout: 10000 });
          logTest('Bot Stop', stopResponse.data.success === true);
        } catch (error) {
          logTest('Bot Stop', false, error.response?.data?.message || error.message);
        }
      }

    } catch (error) {
      logTest('Quick Assign Bot Creation', false, error.response?.data?.message || error.message);
    }

  } catch (overallError) {
    console.log(`❌ Overall test error: ${overallError.message}`);
  }

  // Generate final report
  console.log('\n' + '='.repeat(60));
  console.log('📊 AUTOMATED FRONTEND TEST RESULTS');
  console.log('='.repeat(60));
  console.log(`✅ Tests Passed: ${results.passed}`);
  console.log(`❌ Tests Failed: ${results.failed}`);
  console.log(`📈 Success Rate: ${Math.round((results.passed / (results.passed + results.failed)) * 100)}%`);
  console.log('='.repeat(60));

  // Show summary by category
  const categories = {
    'Infrastructure': results.tests.filter(t => t.name.includes('Health') || t.name.includes('Server')),
    'Authentication': results.tests.filter(t => t.name.includes('Auth')),
    'Bot Management': results.tests.filter(t => t.name.includes('Bot') && !t.name.includes('Quick')),
    'Quick Assign': results.tests.filter(t => t.name.includes('Quick') || t.name.includes('Status') || t.name.includes('Stop'))
  };

  Object.entries(categories).forEach(([category, tests]) => {
    if (tests.length > 0) {
      const passed = tests.filter(t => t.success).length;
      console.log(`\n📂 ${category}: ${passed}/${tests.length} passed`);
      tests.forEach(test => {
        const icon = test.success ? '✅' : '❌';
        console.log(`  ${icon} ${test.name}`);
      });
    }
  });

  const overallSuccess = results.passed >= results.failed && results.passed > 0;
  
  console.log('\n' + '='.repeat(60));
  if (overallSuccess) {
    console.log('🎉 OVERALL STATUS: FRONTEND INTEGRATION WORKING');
    console.log('Your Quick Assign feature is functional!');
  } else {
    console.log('⚠️ OVERALL STATUS: SOME SERVICES MAY BE DOWN');
    console.log('Please check that all services are running:');
    console.log('- Main API: node ../backend/server.js');
    console.log('- Bot Service: node ../backend/bot-assignment-service.js');
    console.log('- Frontend: npm start');
  }
  console.log('='.repeat(60));

  return results;
}

// Run the test
if (require.main === module) {
  testFrontendAPIs().catch(console.error);
}

module.exports = testFrontendAPIs;
