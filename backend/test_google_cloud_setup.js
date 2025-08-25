const fs = require('fs');
const path = require('path');

console.log('🔧 Google Cloud API Setup Helper');
console.log('==================================');

// Check current configuration
console.log('\n1. Checking current configuration...');
const envFile = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envFile, 'utf8');

const projectId = envContent.match(/GOOGLE_CLOUD_PROJECT_ID=(.*)/)?.[1];
const credentialsPath = envContent.match(/GOOGLE_APPLICATION_CREDENTIALS=(.*)/)?.[1];

console.log(`Current Project ID: ${projectId}`);
console.log(`Current Credentials Path: ${credentialsPath}`);

// Check if credentials file exists
const fullCredentialsPath = path.join(__dirname, credentialsPath);
const credentialsExist = fs.existsSync(fullCredentialsPath);
console.log(`Credentials file exists: ${credentialsExist}`);

if (!credentialsExist) {
    console.log('\n❌ ISSUE FOUND: Service account key file missing!');
    console.log('\n🔧 TO FIX THIS:');
    console.log('1. Go to: https://console.cloud.google.com/iam-admin/serviceaccounts?project=voicebotai-39243');
    console.log('2. Click on: firebase-adminsdk-fbsvc@voicebotai-39243.iam.gserviceaccount.com');
    console.log('3. Go to "Keys" tab');
    console.log('4. Click "Add Key" → "Create New Key" → Choose "JSON"');
    console.log('5. Download and save as: voicebotai-39243-firebase-adminsdk-fbsvc.json');
    console.log('6. Place the file in the backend directory');
    console.log('\n⚠️  IMPORTANT: The file should be named exactly: voicebotai-39243-firebase-adminsdk-fbsvc.json');
} else {
    console.log('\n✅ Credentials file found! Testing connection...');
    
    // Try to initialize Google Cloud services
    try {
        process.env.GOOGLE_APPLICATION_CREDENTIALS = fullCredentialsPath;
        
        // Test Text-to-Speech
        console.log('\n2. Testing Text-to-Speech API...');
        const textToSpeech = require('@google-cloud/text-to-speech');
        const ttsClient = new textToSpeech.TextToSpeechClient();
        
        ttsClient.listVoices()
            .then((voices) => {
                console.log('✅ Text-to-Speech API: Working!');
                console.log(`Available voices: ${voices[0].length}`);
            })
            .catch((error) => {
                console.log('❌ Text-to-Speech API: Error!');
                console.log('Error:', error.message);
                console.log('\n🔧 TO FIX: Enable Cloud Text-to-Speech API');
                console.log('Go to: https://console.cloud.google.com/apis/library/texttospeech.googleapis.com?project=voicebotai-39243');
            });
        
        // Test Speech-to-Text
        console.log('\n3. Testing Speech-to-Text API...');
        const speech = require('@google-cloud/speech');
        const speechClient = new speech.SpeechClient();
        
        // Just test client creation
        console.log('✅ Speech-to-Text API: Client created successfully!');
        
    } catch (error) {
        console.log('❌ Google Cloud initialization failed!');
        console.log('Error:', error.message);
        
        if (error.message.includes('Could not load the default credentials')) {
            console.log('\n🔧 TO FIX:');
            console.log('1. Make sure the service account key file is correct');
            console.log('2. The file should contain valid JSON with project_id: voicebotai-39243');
            console.log('3. Check that the service account has the correct permissions');
        }
    }
}

console.log('\n📋 REQUIRED APIS TO ENABLE:');
console.log('1. Cloud Text-to-Speech API: https://console.cloud.google.com/apis/library/texttospeech.googleapis.com?project=voicebotai-39243');
console.log('2. Cloud Speech-to-Text API: https://console.cloud.google.com/apis/library/speech.googleapis.com?project=voicebotai-39243');
console.log('3. Cloud Firestore API: https://console.cloud.google.com/apis/library/firestore.googleapis.com?project=voicebotai-39243');

console.log('\n🔐 REQUIRED PERMISSIONS:');
console.log('Your service account needs these roles:');
console.log('- Cloud Text-to-Speech API User');
console.log('- Cloud Speech-to-Text API User');  
console.log('- Firebase Admin SDK Service Agent');
console.log('- Project Editor (or custom roles with required permissions)');

console.log('\n📝 NEXT STEPS:');
console.log('1. Download the service account key (if not done)');
console.log('2. Enable the required APIs');
console.log('3. Run this script again to test');
console.log('4. Restart your backend server');
