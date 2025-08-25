const fs = require('fs');
const path = require('path');

console.log('🚀 Alphonic Bots Backend Setup');
console.log('================================\n');

// Check if environment file exists
const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found. Please create it first.');
  process.exit(1);
}

console.log('✅ .env file found');

// Check if service account key exists
const serviceAccountPath = path.join(__dirname, 'config', 'service-account-key.json');
if (!fs.existsSync(serviceAccountPath)) {
  console.error('❌ Service account key file not found.');
  process.exit(1);
}

console.log('✅ Service account key file found');

// Read and validate service account key
try {
  const serviceAccountKey = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
  
  console.log('\n📋 Current Configuration:');
  console.log(`Project ID: ${serviceAccountKey.project_id}`);
  console.log(`Client Email: ${serviceAccountKey.client_email}`);
  
  // Check if it's still the dummy key
  if (serviceAccountKey.private_key.includes('YOUR_PRIVATE_KEY_HERE')) {
    console.log('\n⚠️  WARNING: You are using a dummy service account key!');
    console.log('\n🔧 To get your actual Firebase service account key:');
    console.log('1. Go to https://console.firebase.google.com/project/alphonic-67177/settings/serviceaccounts/adminsdk');
    console.log('2. Click "Generate new private key"');
    console.log('3. Download the JSON file');
    console.log('4. Replace the content of config/service-account-key.json with the downloaded content');
    console.log('5. Update your .env file with the correct values:');
    console.log('   FIREBASE_CLIENT_EMAIL=<client_email_from_json>');
    console.log('   FIREBASE_PRIVATE_KEY=<private_key_from_json>');
  } else {
    console.log('✅ Service account key appears to be valid');
  }
} catch (error) {
  console.error('❌ Invalid service account key JSON:', error.message);
  process.exit(1);
}

console.log('\n🔧 Google Cloud TTS/STT Setup:');
console.log('1. Go to https://console.cloud.google.com/project/alphonic-67177');
console.log('2. Enable the following APIs:');
console.log('   • Cloud Text-to-Speech API');
console.log('   • Cloud Speech-to-Text API');
console.log('3. The same service account key will work for both Firebase and Google Cloud');

console.log('\n🧪 Testing Firebase Connection:');
console.log('Run: node test_firebase.js');

console.log('\n🧪 Testing Google Cloud APIs:');
console.log('Run: node test_google_cloud.js');

console.log('\n🧪 Testing Vicidial Integration:');
console.log('Run: node test_vicidial.js');

console.log('\n🧪 Testing Complete Backend:');
console.log('Run: node test_api.js');

console.log('\n🎉 Setup complete! Follow the steps above to configure your credentials.');
