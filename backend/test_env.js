require('dotenv').config();

console.log('=== ENVIRONMENT VARIABLES TEST ===');
console.log('GOOGLE_CLOUD_PROJECT_ID:', process.env.GOOGLE_CLOUD_PROJECT_ID);
console.log('ASTERISK_HOST:', process.env.ASTERISK_HOST);
console.log('ASTERISK_PORT:', process.env.ASTERISK_PORT);
console.log('VOSK_MODEL_PATH:', process.env.VOSK_MODEL_PATH);
console.log('FIREBASE_PROJECT_ID:', process.env.FIREBASE_PROJECT_ID);
console.log('==================================='); 