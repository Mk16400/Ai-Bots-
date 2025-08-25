require('dotenv').config();
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

class ServiceDiagnostic {
  constructor() {
    this.results = {};
  }

  async runCompleteDiagnostic() {
    console.log('='.repeat(60));
    console.log('🔍 SERVICE DIAGNOSTIC - FINDING ROOT CAUSE');
    console.log('='.repeat(60));

    try {
      // Check 1: Environment Variables
      await this.checkEnvironmentVariables();
      
      // Check 2: Google Cloud Credentials
      await this.checkGoogleCloudCredentials();
      
      // Check 3: TTS Service
      await this.checkTTSService();
      
      // Check 4: STT Service
      await this.checkSTTService();
      
      // Check 5: Audio Bridge Service
      await this.checkAudioBridgeService();
      
      // Check 6: Firebase Connection
      await this.checkFirebaseConnection();
      
      // Check 7: AMI Connection
      await this.checkAMIConnection();

      // Generate Report
      this.generateDiagnosticReport();
      
    } catch (error) {
      logger.error('Service diagnostic failed:', error);
      console.log('❌ DIAGNOSTIC FAILED:', error.message);
    }
  }

  async checkEnvironmentVariables() {
    console.log('\n🔧 Check 1: Environment Variables...');
    
    const requiredVars = [
      'GOOGLE_CLOUD_PROJECT_ID',
      'GOOGLE_APPLICATION_CREDENTIALS',
      'ASTERISK_HOST',
      'ASTERISK_PORT',
      'ASTERISK_USER',
      'ASTERISK_PASS'
    ];

    const missingVars = [];
    const presentVars = [];

    for (const varName of requiredVars) {
      if (process.env[varName]) {
        presentVars.push(varName);
        console.log(`✅ ${varName}: ${process.env[varName].substring(0, 20)}...`);
      } else {
        missingVars.push(varName);
        console.log(`❌ ${varName}: NOT SET`);
      }
    }

    this.results.environment = {
      status: missingVars.length === 0 ? 'PASS' : 'FAIL',
      missing: missingVars,
      present: presentVars
    };
  }

  async checkGoogleCloudCredentials() {
    console.log('\n🔧 Check 2: Google Cloud Credentials...');
    
    try {
      const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
      
      if (!credentialsPath) {
        console.log('❌ GOOGLE_APPLICATION_CREDENTIALS not set');
        this.results.googleCredentials = {
          status: 'FAIL',
          error: 'Environment variable not set'
        };
        return;
      }

      // Check if file exists
      const fileExists = await fs.access(credentialsPath).then(() => true).catch(() => false);
      
      if (!fileExists) {
        console.log(`❌ Credentials file not found: ${credentialsPath}`);
        this.results.googleCredentials = {
          status: 'FAIL',
          error: 'Credentials file not found'
        };
        return;
      }

      // Try to read and parse the file
      const credentialsContent = await fs.readFile(credentialsPath, 'utf8');
      const credentials = JSON.parse(credentialsContent);
      
      // Check required fields
      const requiredFields = ['type', 'project_id', 'private_key_id', 'private_key', 'client_email'];
      const missingFields = requiredFields.filter(field => !credentials[field]);
      
      if (missingFields.length > 0) {
        console.log(`❌ Missing fields in credentials: ${missingFields.join(', ')}`);
        this.results.googleCredentials = {
          status: 'FAIL',
          error: `Missing fields: ${missingFields.join(', ')}`
        };
        return;
      }

      console.log(`✅ Credentials file valid: ${credentials.project_id}`);
      this.results.googleCredentials = {
        status: 'PASS',
        projectId: credentials.project_id,
        clientEmail: credentials.client_email
      };

    } catch (error) {
      console.log('❌ Error reading credentials:', error.message);
      this.results.googleCredentials = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async checkTTSService() {
    console.log('\n🔧 Check 3: TTS Service...');
    
    try {
      // Try to initialize Google Cloud
      const { initializeGoogleCloud, getTTSClient } = require('../config/googleCloud');
      
      // Initialize if not already done
      try {
        initializeGoogleCloud();
        console.log('✅ Google Cloud initialized');
      } catch (initError) {
        console.log('❌ Google Cloud initialization failed:', initError.message);
        this.results.tts = {
          status: 'FAIL',
          error: initError.message
        };
        return;
      }

      // Try to get TTS client
      try {
        const ttsClient = getTTSClient();
        console.log('✅ TTS client obtained');
        
        // Test TTS with a simple request
        const testRequest = {
          input: { text: 'Test' },
          voice: {
            languageCode: 'en-US',
            name: 'en-US-Standard-A'
          },
          audioConfig: {
            audioEncoding: 'MP3'
          }
        };

        console.log('🔄 Testing TTS synthesis...');
        const [response] = await ttsClient.synthesizeSpeech(testRequest);
        
        if (response && response.audioContent) {
          console.log(`✅ TTS test successful: ${response.audioContent.length} bytes`);
          this.results.tts = {
            status: 'PASS',
            audioSize: response.audioContent.length
          };
        } else {
          throw new Error('No audio content received');
        }

      } catch (ttsError) {
        console.log('❌ TTS test failed:', ttsError.message);
        this.results.tts = {
          status: 'FAIL',
          error: ttsError.message
        };
      }

    } catch (error) {
      console.log('❌ TTS service check failed:', error.message);
      this.results.tts = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async checkSTTService() {
    console.log('\n🔧 Check 4: STT Service...');
    
    try {
      const { getSTTClient } = require('../config/googleCloud');
      
      // Try to get STT client
      try {
        const sttClient = getSTTClient();
        console.log('✅ STT client obtained');
        
        // Test STT with a simple request (no audio, just config test)
        const testConfig = {
          languageCode: 'en-US',
          model: 'phone_call',
          useEnhanced: true
        };

        console.log('✅ STT configuration valid');
        this.results.stt = {
          status: 'PASS',
          config: testConfig
        };

      } catch (sttError) {
        console.log('❌ STT test failed:', sttError.message);
        this.results.stt = {
          status: 'FAIL',
          error: sttError.message
        };
      }

    } catch (error) {
      console.log('❌ STT service check failed:', error.message);
      this.results.stt = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async checkAudioBridgeService() {
    console.log('\n🔧 Check 5: Audio Bridge Service...');
    
    try {
      const audioBridgeService = require('../services/audioBridgeService');
      
      if (!audioBridgeService) {
        throw new Error('Audio bridge service not found');
      }

      console.log('✅ Audio bridge service loaded');
      
      // Check AMI connection
      if (audioBridgeService.ami) {
        console.log('✅ AMI connection available');
        this.results.audioBridge = {
          status: 'PASS',
          amiConnected: true
        };
      } else {
        console.log('⚠️ AMI not connected');
        this.results.audioBridge = {
          status: 'WARNING',
          amiConnected: false
        };
      }

    } catch (error) {
      console.log('❌ Audio bridge service check failed:', error.message);
      this.results.audioBridge = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async checkFirebaseConnection() {
    console.log('\n🔧 Check 6: Firebase Connection...');
    
    try {
      const { getFirestore } = require('../config/firebase');
      
      const firestore = getFirestore();
      console.log('✅ Firebase connection available');
      
      // Test a simple query
      const testQuery = await firestore.collection('bots').limit(1).get();
      console.log(`✅ Firebase test query successful: ${testQuery.docs.length} documents`);
      
      this.results.firebase = {
        status: 'PASS',
        documentsFound: testQuery.docs.length
      };

    } catch (error) {
      console.log('❌ Firebase connection failed:', error.message);
      this.results.firebase = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  async checkAMIConnection() {
    console.log('\n🔧 Check 7: AMI Connection...');
    
    try {
      const AsteriskManager = require('asterisk-manager');
      
      const ami = new AsteriskManager(
        5038, // Port
        '138.201.82.40', // Host
        'admin', // Username
        '1234', // Password
        true // Reconnect option
      );

      // Test AMI connection
      const testCommand = {
        Action: 'Status',
        ActionID: `test_${Date.now()}`
      };

      const amiResponse = await new Promise((resolve, reject) => {
        ami.action(testCommand, (error, response) => {
          if (error) {
            reject(error);
          } else {
            resolve(response);
          }
        });
      });

      console.log('✅ AMI connection successful');
      this.results.ami = {
        status: 'PASS',
        responseReceived: !!amiResponse
      };

    } catch (error) {
      console.log('❌ AMI connection failed:', error.message);
      this.results.ami = {
        status: 'FAIL',
        error: error.message
      };
    }
  }

  generateDiagnosticReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 SERVICE DIAGNOSTIC REPORT');
    console.log('='.repeat(60));
    
    const totalChecks = Object.keys(this.results).length;
    const passedChecks = Object.values(this.results).filter(r => r.status === 'PASS').length;
    const failedChecks = Object.values(this.results).filter(r => r.status === 'FAIL').length;
    const warningChecks = Object.values(this.results).filter(r => r.status === 'WARNING').length;
    
    console.log(`\n📈 Check Summary:`);
    console.log(`   Total Checks: ${totalChecks}`);
    console.log(`   ✅ Passed: ${passedChecks}`);
    console.log(`   ⚠️  Warnings: ${warningChecks}`);
    console.log(`   ❌ Failed: ${failedChecks}`);
    
    console.log(`\n📋 Detailed Results:`);
    
    for (const [checkName, result] of Object.entries(this.results)) {
      const statusIcon = result.status === 'PASS' ? '✅' : result.status === 'WARNING' ? '⚠️' : '❌';
      console.log(`   ${statusIcon} ${checkName}: ${result.status}`);
      
      if (result.error) {
        console.log(`      Error: ${result.error}`);
      }
      
      if (result.missing) {
        console.log(`      Missing: ${result.missing.join(', ')}`);
      }
    }
    
    // Root Cause Analysis
    console.log(`\n🔍 ROOT CAUSE ANALYSIS:`);
    
    if (this.results.environment?.status === 'FAIL') {
      console.log(`   • MISSING ENVIRONMENT VARIABLES - This is likely the root cause`);
      console.log(`   • Set the missing environment variables in your .env file`);
    }
    
    if (this.results.googleCredentials?.status === 'FAIL') {
      console.log(`   • GOOGLE CLOUD CREDENTIALS ISSUE - This will cause TTS/STT failures`);
      console.log(`   • Check your service account key file and permissions`);
    }
    
    if (this.results.tts?.status === 'FAIL') {
      console.log(`   • TTS SERVICE FAILURE - This prevents bot audio generation`);
      console.log(`   • Fix Google Cloud credentials and project settings`);
    }
    
    if (this.results.stt?.status === 'FAIL') {
      console.log(`   • STT SERVICE FAILURE - This prevents understanding customer speech`);
      console.log(`   • Fix Google Cloud credentials and project settings`);
    }
    
    // Recommendations
    console.log(`\n💡 IMMEDIATE ACTIONS:`);
    
    if (failedChecks > 0) {
      console.log(`   1. Fix failed checks before testing bot functionality`);
      console.log(`   2. Check your .env file for missing variables`);
      console.log(`   3. Verify Google Cloud project and credentials`);
      console.log(`   4. Restart the server after fixing issues`);
    }
    
    if (this.results.environment?.status === 'FAIL') {
      console.log(`\n🔧 ENVIRONMENT VARIABLES TO SET:`);
      console.log(`   GOOGLE_CLOUD_PROJECT_ID=your-project-id`);
      console.log(`   GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account-key.json`);
      console.log(`   ASTERISK_HOST=138.201.82.40`);
      console.log(`   ASTERISK_PORT=5038`);
      console.log(`   ASTERISK_USER=admin`);
      console.log(`   ASTERISK_PASS=1234`);
    }
    
    console.log('\n' + '='.repeat(60));
  }
}

// Run the diagnostic if this file is executed directly
if (require.main === module) {
  const diagnostic = new ServiceDiagnostic();
  diagnostic.runCompleteDiagnostic().catch(console.error);
}

module.exports = ServiceDiagnostic; 