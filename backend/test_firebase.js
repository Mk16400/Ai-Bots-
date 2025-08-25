require('dotenv').config();
const { initializeFirebase, createDocument, getDocuments, COLLECTIONS } = require('./config/firebase');

async function testFirebase() {
  console.log('🔥 Testing Firebase Connection...');
  console.log('Project ID:', process.env.FIREBASE_PROJECT_ID);
  
  try {
    // Initialize Firebase
    await initializeFirebase();
    console.log('✅ Firebase initialized successfully');
    
    // Test creating a document
    const testBot = {
      name: 'Test Bot',
      description: 'Firebase connection test',
      voice: 'en-US-Standard-A',
      script: 'Hello, this is a test bot',
      intents: [],
      isActive: false,
      createdAt: new Date().toISOString()
    };
    
    console.log('\n📝 Creating test bot...');
    const docId = await createDocument(COLLECTIONS.BOTS, testBot);
    console.log('✅ Test bot created with ID:', docId);
    
    // Test reading documents
    console.log('\n📖 Reading all bots...');
    const bots = await getDocuments(COLLECTIONS.BOTS);
    console.log(`✅ Found ${bots.length} bots in database`);
    
    if (bots.length > 0) {
      console.log('📋 Latest bot:');
      console.log(JSON.stringify(bots[bots.length - 1], null, 2));
    }
    
    console.log('\n🎉 Firebase test completed successfully!');
    
  } catch (error) {
    console.error('❌ Firebase test failed:', error.message);
    
    if (error.message.includes('private_key')) {
      console.log('\n💡 This error usually means:');
      console.log('1. You need to download the actual Firebase service account key');
      console.log('2. Replace the dummy key in config/service-account-key.json');
      console.log('3. Update the FIREBASE_PRIVATE_KEY in .env file');
    }
    
    if (error.message.includes('project_id')) {
      console.log('\n💡 This error usually means:');
      console.log('1. Check your FIREBASE_PROJECT_ID in .env file');
      console.log('2. Make sure it matches your Firebase project ID: alphonic-67177');
    }
    
    process.exit(1);
  }
}

testFirebase();
