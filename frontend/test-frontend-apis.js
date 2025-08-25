const axios = require('axios');

async function testFrontendAPIs() {
  console.log('🚀 Testing Frontend APIs...\n');
  
  try {
    // Step 1: Test authentication
    console.log('1️⃣ Testing authentication...');
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      username: '9999',
      password: 'kljKDOOytr789',
      userType: 'admin'
    });
    
    if (loginResponse.data.success) {
      console.log('✅ Authentication successful');
      const token = loginResponse.data.token;
      
      // Step 2: Test bot creation
      console.log('\n2️⃣ Testing bot creation...');
      const createBotResponse = await axios.post('http://localhost:5000/api/bots', {
        name: 'Frontend Test Bot',
        script: 'Hello! This is a test bot created via frontend API.',
        voice: 'en-US-Standard-A',
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi'],
            response: 'Hello there!',
            action: 'continue'
          }
        ]
      }, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (createBotResponse.data.success) {
        console.log('✅ Bot creation successful:', createBotResponse.data.bot.id);
        
        // Step 3: Test bot assignment
        console.log('\n3️⃣ Testing bot assignment...');
        const assignResponse = await axios.post(
          `http://localhost:5000/api/bots/${createBotResponse.data.bot.id}/assign-agent`,
          {
            agentId: '8027',
            campaign: '001'
          },
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        );
        
        if (assignResponse.data.success) {
          console.log('✅ Bot assignment successful');
        } else {
          console.log('❌ Bot assignment failed:', assignResponse.data);
        }
      } else {
        console.log('❌ Bot creation failed:', createBotResponse.data);
      }
      
      // Step 4: Test Quick Assign API
      console.log('\n4️⃣ Testing Quick Assign API...');
      const quickAssignResponse = await axios.post('http://localhost:3001/api/bot/create-and-assign', {
        agentId: '8028',
        campaign: '001',
        botConfig: {
          name: 'Quick Assign Frontend Test Bot',
          script: 'Hello! This is a quick assign test bot.'
        }
      });
      
      if (quickAssignResponse.data.success) {
        console.log('✅ Quick Assign successful:', quickAssignResponse.data);
        
        // Test status
        console.log('\n4a️⃣ Testing bot status...');
        const statusResponse = await axios.get(`http://localhost:3001/api/bot/${quickAssignResponse.data.botId}/status`);
        if (statusResponse.data.success) {
          console.log('✅ Bot status retrieved:', statusResponse.data);
        }
        
        // Test stop
        console.log('\n4b️⃣ Testing bot stop...');
        const stopResponse = await axios.post(`http://localhost:3001/api/bot/${quickAssignResponse.data.botId}/stop`);
        if (stopResponse.data.success) {
          console.log('✅ Bot stopped successfully');
        }
      } else {
        console.log('❌ Quick Assign failed:', quickAssignResponse.data);
      }
      
      // Step 5: Test data retrieval
      console.log('\n5️⃣ Testing data retrieval...');
      
      try {
        const botsResponse = await axios.get('http://localhost:5000/api/bots', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        console.log(`✅ Retrieved ${botsResponse.data.bots?.length || 0} bots`);
      } catch (error) {
        console.log('❌ Bots retrieval failed:', error.response?.data || error.message);
      }
      
    } else {
      console.log('❌ Authentication failed:', loginResponse.data);
    }
    
    console.log('\n🎉 Frontend API testing completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testFrontendAPIs();
