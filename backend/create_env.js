const fs = require('fs');

const envContent = `# Google Cloud Configuration
GOOGLE_CLOUD_PROJECT_ID=voicebotai-39243
GOOGLE_APPLICATION_CREDENTIALS=./config/voicebotai-39243-8dc1643e3e21.json

# Asterisk AMI Configuration
ASTERISK_HOST=138.201.82.40
ASTERISK_PORT=5038
ASTERISK_USER=admin
ASTERISK_PASS=1234

# Firebase Configuration
FIREBASE_PROJECT_ID=voicebotai-39243
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@voicebotai-39243.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDQ114A9i9WhaHD\\n3WVbtaKpLtIZt5M5OIp954mDfhwdSK+XPCkDSO7PRTTv1281fgct10iwmiCKPsus\\nARfRQ2dXfh/iZ43kBJKGrMXTgI4bZUIjVSxzkBzvOa9UmX/FH8Ut/I0cv6ztkQww\\nlzJvW7fKcrkDWOOYfrXYJKuTKCpFA/+N4OoQP8mlmPOlbYz4xI30BPlEvyppwnh1\\nYiSOnvsS1t/xaLPKl9x9oeaixpZGX/Ip7AZanQ/US2RxlBYXXQH9ZQLptYGcalOF\\nMn8ffVIQL7vUke+MTAXXIu0ZNOKZEaOr3E2zOzOZCuKlVidp9uLDaqAWXwFt2w4t\\nAfIx+8hxAgMBAAECggEABj9qSFvcMXZH3XPqMaECZSPe8VLLACCfSdBpnJZ/hO5P\\nsECe/iXjI/VEklK7cbL0yCMFCKFGcLb/Nr23L4bf+KNFI0EXDW7A6zbXNjz+0ZKp\\nGEFlAMPUVVMj2gqQ44s/Cq/pbDbSfYO/V3+km8PHM4PQZHEtbpCjDKHkJtFMmc7Ar\\ntW8MusYaNc9ta03n0dq5Qu6ROxSfNeSibEpfXhLAMJAIePF46llw6HAWVmLSbTYA\\nhf6cwSZ63zi83H2Esd5jOkDfvq7yUthsKuu/3KAgmuwXxYcz5Cbcrr48WVGEx2G0f\\nUr/o5HxtJz8so60cpxPI0sUqM39Vfm+myu+A8NI8bwKBgQDpnRSlMKn6AvbnWXcu\\noa/Au0Dfd3ZNBV240GDuyCl5w3rb/ieJ4yGR303lkJpkBNkDa2YYhKePMGPKmcghg\\nFBll+rRp82Sjjb/XvWO6YWCeuyPwVBk4akxKuHsK+mMClQ6wgpbIgbJ7JxFXBS0X\\nsgB26+SbMe+RCe4zlHZAuYQHmwKBgQDk2pTe8RqNutYHcUy5svRVDcls/FTVBsAf\\nNggCJXNNhd7hw5Ltng3/RkMGvQcRUUProVQhTUnezQ62S5s+XXW1wEbxe9YsyGZg1\\ng9l9/rZMVP6RnMJdQNSCmIfKr+dEQ6l/XkSHmdVmCC7+OL5zSKEp7NZU48VGxJ2/\\nmYegGwy+4wKBgDOQyrffT0BExilJyuw39/o9qRd2Nvv0tTAy5YkwSvqTz8zCQHyYe\\njpBmXAlqK8ocD9LjZ/22A2RPtW/sB9E9XoXWGvCwGuzHIyt50IOZbvxajopD5fU/\\n8Wsk4XQA5M3zHPT1Plcv2be5Xeh5agSq89NMMKn/fO+Ql7wBPqvKKgIw1AoGBAMAg\\nDPj5OoyfvMz0vi/r35mEAIUBdYp9p07MfDjVeBQMeQg1zmrBh838k825DcSnU202\\n7c1dn2YcvBxmrwJpCdYa3aRuyVPfDtxme3F+I7cDZ9AA5V96bK3SttbVgZWv2zdZC\\n4o9ggzmsRx9freuEnuBelzUfHuAhcjmG/8hWzSV3AoGAKLlAWWj2neDqn+8cdWTa\\npob8JKdXKw66l5ItD/mhb9jmmi7Z3JZHUOB8J+qJ1+nL9tUKM9DoUVDkQHND8Bqv\\nzOROOBOktQ/k3/Ms7XD2eGN/UITEW/keMTzmibbBQz2AzgBwJLnKBU1cwbrpOsEXT\\noRwnmOQK6gmdl+4Uhob30uw=\\n-----END PRIVATE KEY-----\\n"

# Vicidial Configuration
VICIDIAL_BASE_URL=https://allegientlead.dialerhosting.com/A11EgIeNt
VICIDIAL_ADMIN_URL=https://allegientlead.dialerhosting.com/A11EgIeNt/admin.php
VICIDIAL_AGENT_URL=https://allegientlead.dialerhosting.com/agc/vicidial.php
VICIDIAL_API_URL=https://allegientlead.dialerhosting.com/agc/api.php
VICIDIAL_USER=9999

# Audio Configuration
VICIDIAL_AUDIO_DIR=/var/lib/asterisk/sounds/
AUDIO_CACHE_DIR=./audio_cache/
AUDIO_OUTPUT_DIR=./audio_output/

# Vosk Configuration
VOSK_MODEL_PATH=./models/vosk-model-small-en-us-0.15

# Server Configuration
NODE_ENV=development
PORT=5000
HOST=localhost
JWT_SECRET=alphonic-bots-jwt-secret-2024-secure-key

# Logging Configuration
LOG_LEVEL=info
AMI_DEBUG=false

# Bot Configuration
MAX_CONCURRENT_CALLS=10
CALL_TIMEOUT=30000
CONVERSATION_TIMEOUT=300000
`;

fs.writeFileSync('.env', envContent, 'utf8');
console.log('✅ .env file created successfully with proper line endings'); 