const botService = require('./services/botService');
const logger = require('./utils/logger');
const { initializeFirebase } = require('./config/firebase');

// Initialize Firebase before using any services
initializeFirebase();

async function createTestBot() {
    try {
        console.log('🤖 Creating test bot for assignment testing...');
        
        const testBot = {
            name: 'Test Agent Bot 001',
            description: 'Test bot for agent assignment and status testing',
            isActive: true,
            settings: {
                language: 'en',
                voice: 'alloy',
                responseStyle: 'professional',
                script: 'Hello, this is a test bot. How can I help you today?'
            },
            campaigns: ['001'],
            createdBy: 'system'
        };
        
        const createdBot = await botService.createBot(testBot);
        
        console.log('✅ Test bot created successfully!');
        console.log('Bot ID:', createdBot.id);
        console.log('Bot Name:', createdBot.name);
        console.log('Is Active:', createdBot.isActive);
        
        return createdBot;
        
    } catch (error) {
        console.error('❌ Failed to create test bot:', error.message);
        throw error;
    }
}

// Run the script
createTestBot()
    .then((bot) => {
        console.log('\n🏁 Test bot creation completed');
        console.log('You can now use Bot ID:', bot.id, 'for testing');
        process.exit(0);
    })
    .catch((error) => {
        console.error('💥 Script failed:', error);
        process.exit(1);
    });
