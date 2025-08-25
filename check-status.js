const axios = require('axios');

async function checkStatus() {
    try {
        const response = await axios.get('http://localhost:5000/api/bot-activation-status');
        console.log('=== SYSTEM STATUS ===');
        console.log(JSON.stringify(response.data, null, 2));
        
        if (response.data.agentStatuses) {
            console.log('\n=== AGENT DETAILS ===');
            response.data.agentStatuses.forEach(agent => {
                console.log(`Agent ${agent.agentId}: ${agent.currentStatus} (Bot: ${agent.assignedBotId || 'None'})`);
            });
        }
    } catch (error) {
        console.error('Error checking status:', error.response?.data || error.message);
    }
}

checkStatus();
