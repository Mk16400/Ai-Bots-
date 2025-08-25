#!/usr/bin/env node

/**
 * Vicidial Audio Debug Tool
 * Diagnoses why bot audio isn't being heard in call monitoring
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

class VicidialAudioDebugger {
  constructor() {
    this.config = {
      vicidialUrl: 'https://allegientlead.dialerhosting.com',
      vicidialUser: '9999',
      vicidialPass: 'kljKDOOytr789',
      asteriskHost: '138.201.82.40',
      asteriskPort: 5038,
      asteriskUser: 'admin',
      asteriskPass: '1234'
    };
    
    this.results = [];
    this.audioIssues = [];
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const colors = {
      success: '\x1b[32m✅',
      error: '\x1b[31m❌', 
      warning: '\x1b[33m⚠️',
      info: '\x1b[36mℹ️',
      debug: '\x1b[35m🔍'
    };
    
    console.log(`${colors[type] || colors.info} [${timestamp}] ${message}\x1b[0m`);
    
    this.results.push({
      timestamp,
      message,
      type
    });
  }

  async checkVicidialConnection() {
    this.log('🔍 Checking Vicidial connection...', 'debug');
    
    try {
      // Test basic connectivity
      const testUrl = `${this.config.vicidialUrl}/agc/api.php`;
      const response = await axios.get(testUrl, {
        params: {
          version: '2.14',
          source: 'test',
          user: this.config.vicidialUser,
          pass: this.config.vicidialPass,
          agent_user: this.config.vicidialUser,
          function: 'version'
        },
        timeout: 10000
      });
      
      if (response.data.includes('SUCCESS')) {
        this.log('Vicidial API connection: SUCCESSFUL', 'success');
        return true;
      } else {
        this.log(`Vicidial API response: ${response.data}`, 'warning');
        return false;
      }
    } catch (error) {
      this.log(`Vicidial connection failed: ${error.message}`, 'error');
      this.audioIssues.push({
        issue: 'vicidial_connection',
        description: 'Cannot connect to Vicidial API',
        severity: 'high',
        fix: 'Check network connectivity and Vicidial credentials'
      });
      return false;
    }
  }

  async checkAsteriskAMI() {
    this.log('🔍 Checking Asterisk AMI connection...', 'debug');
    
    return new Promise((resolve) => {
      const net = require('net');
      const socket = new net.Socket();
      
      socket.setTimeout(5000);
      
      socket.on('connect', () => {
        this.log('Asterisk AMI connection: SUCCESSFUL', 'success');
        socket.destroy();
        resolve(true);
      });
      
      socket.on('error', (error) => {
        this.log(`Asterisk AMI connection failed: ${error.message}`, 'error');
        this.audioIssues.push({
          issue: 'asterisk_ami',
          description: 'Cannot connect to Asterisk Manager Interface',
          severity: 'high',
          fix: 'Check Asterisk server status and AMI configuration'
        });
        resolve(false);
      });
      
      socket.on('timeout', () => {
        this.log('Asterisk AMI connection timed out', 'error');
        socket.destroy();
        resolve(false);
      });
      
      socket.connect(this.config.asteriskPort, this.config.asteriskHost);
    });
  }

  async checkAudioDirectories() {
    this.log('🔍 Checking audio directory configuration...', 'debug');
    
    const audioDir = './audio_output';
    const cacheDir = './audio_cache';
    
    try {
      // Check if local audio directories exist
      if (!fs.existsSync(audioDir)) {
        fs.mkdirSync(audioDir, { recursive: true });
        this.log(`Created audio directory: ${audioDir}`, 'info');
      } else {
        this.log(`Audio directory exists: ${audioDir}`, 'success');
      }
      
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
        this.log(`Created cache directory: ${cacheDir}`, 'info');
      } else {
        this.log(`Cache directory exists: ${cacheDir}`, 'success');
      }
      
      // Check for generated audio files
      const audioFiles = fs.readdirSync(audioDir).filter(f => f.endsWith('.wav') || f.endsWith('.gsm'));
      this.log(`Found ${audioFiles.length} audio files in output directory`, audioFiles.length > 0 ? 'success' : 'warning');
      
      if (audioFiles.length === 0) {
        this.audioIssues.push({
          issue: 'no_audio_files',
          description: 'No audio files found in output directory',
          severity: 'medium',
          fix: 'Check TTS generation and audio file creation process'
        });
      }
      
      return true;
    } catch (error) {
      this.log(`Audio directory check failed: ${error.message}`, 'error');
      return false;
    }
  }

  async testTTSGeneration() {
    this.log('🔍 Testing TTS audio generation...', 'debug');
    
    const testScript = "Hello, this is a test bot speaking. Can you hear me?";
    const testFilename = `test_tts_${Date.now()}.wav`;
    const outputPath = path.join('./audio_output', testFilename);
    
    try {
      // Test Google Cloud TTS (assuming you're using it)
      const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
      const client = new TextToSpeechClient();
      
      const request = {
        input: { text: testScript },
        voice: { 
          languageCode: 'en-US',
          name: 'en-US-Standard-A',
          ssmlGender: 'FEMALE'
        },
        audioConfig: {
          audioEncoding: 'LINEAR16',
          sampleRateHertz: 8000 // Asterisk-friendly format
        }
      };
      
      const [response] = await client.synthesizeSpeech(request);
      fs.writeFileSync(outputPath, response.audioContent, 'binary');
      
      this.log(`TTS test file created: ${testFilename}`, 'success');
      
      // Check file size and format
      const stats = fs.statSync(outputPath);
      this.log(`Audio file size: ${stats.size} bytes`, 'info');
      
      if (stats.size < 1000) {
        this.audioIssues.push({
          issue: 'small_audio_file',
          description: 'Generated audio file is very small',
          severity: 'medium',
          fix: 'Check TTS configuration and script content'
        });
      }
      
      return outputPath;
    } catch (error) {
      this.log(`TTS generation failed: ${error.message}`, 'error');
      this.audioIssues.push({
        issue: 'tts_generation',
        description: 'Cannot generate TTS audio files',
        severity: 'high',
        fix: 'Check Google Cloud credentials and TTS service configuration'
      });
      return null;
    }
  }

  async checkAudioFormat(audioFilePath) {
    this.log('🔍 Checking audio format compatibility...', 'debug');
    
    if (!audioFilePath || !fs.existsSync(audioFilePath)) {
      this.log('No audio file to check format', 'warning');
      return false;
    }
    
    return new Promise((resolve) => {
      // Use ffprobe to check audio format
      const ffprobe = spawn('ffprobe', [
        '-v', 'quiet',
        '-print_format', 'json',
        '-show_format',
        '-show_streams',
        audioFilePath
      ]);
      
      let output = '';
      
      ffprobe.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      ffprobe.on('close', (code) => {
        if (code === 0) {
          try {
            const info = JSON.parse(output);
            const audioStream = info.streams.find(s => s.codec_type === 'audio');
            
            if (audioStream) {
              this.log(`Audio format: ${audioStream.codec_name}`, 'info');
              this.log(`Sample rate: ${audioStream.sample_rate}Hz`, 'info');
              this.log(`Channels: ${audioStream.channels}`, 'info');
              this.log(`Duration: ${parseFloat(info.format.duration).toFixed(2)}s`, 'info');
              
              // Check Asterisk compatibility
              const sampleRate = parseInt(audioStream.sample_rate);
              const channels = parseInt(audioStream.channels);
              
              if (sampleRate !== 8000) {
                this.audioIssues.push({
                  issue: 'wrong_sample_rate',
                  description: `Audio sample rate is ${sampleRate}Hz, should be 8000Hz for Asterisk`,
                  severity: 'high',
                  fix: 'Convert audio to 8000Hz sample rate'
                });
              }
              
              if (channels !== 1) {
                this.audioIssues.push({
                  issue: 'wrong_channels',
                  description: `Audio has ${channels} channels, should be 1 (mono) for Asterisk`,
                  severity: 'medium',
                  fix: 'Convert audio to mono'
                });
              }
              
              resolve(true);
            } else {
              this.log('No audio stream found in file', 'error');
              resolve(false);
            }
          } catch (error) {
            this.log(`Error parsing audio info: ${error.message}`, 'error');
            resolve(false);
          }
        } else {
          this.log('FFprobe not available - install ffmpeg to check audio format', 'warning');
          resolve(false);
        }
      });
      
      ffprobe.on('error', (error) => {
        this.log(`FFprobe error: ${error.message}`, 'warning');
        resolve(false);
      });
    });
  }

  async checkVicidialAudioPath() {
    this.log('🔍 Checking Vicidial audio path configuration...', 'debug');
    
    try {
      // Try to get agent status which might reveal audio path issues
      const response = await axios.get(`${this.config.vicidialUrl}/agc/api.php`, {
        params: {
          version: '2.14',
          source: 'test',
          user: this.config.vicidialUser,
          pass: this.config.vicidialPass,
          agent_user: this.config.vicidialUser,
          function: 'agent_status'
        }
      });
      
      this.log(`Agent status response: ${response.data}`, 'info');
      
      if (response.data.includes('not logged in')) {
        this.audioIssues.push({
          issue: 'agent_not_logged_in',
          description: 'Agent is not logged into Vicidial',
          severity: 'high',
          fix: 'Ensure agent is properly logged in before testing audio'
        });
      }
      
      return true;
    } catch (error) {
      this.log(`Vicidial audio path check failed: ${error.message}`, 'error');
      return false;
    }
  }

  async checkCallMonitoring() {
    this.log('🔍 Checking call monitoring configuration...', 'debug');
    
    // Common call monitoring issues
    const monitoringIssues = [
      {
        issue: 'monitoring_disabled',
        description: 'Call monitoring might be disabled in Vicidial',
        severity: 'high',
        fix: 'Enable call monitoring in Vicidial admin panel'
      },
      {
        issue: 'audio_codec_mismatch',
        description: 'Audio codec mismatch between bot and Vicidial',
        severity: 'medium',
        fix: 'Ensure bot uses compatible audio codecs (GSM, ulaw, alaw)'
      },
      {
        issue: 'mixing_bridge_issue',
        description: 'Asterisk mixing bridge not properly configured',
        severity: 'high',
        fix: 'Check Asterisk bridge configuration and modules'
      },
      {
        issue: 'recording_path_issue',
        description: 'Recording path not accessible or configured incorrectly',
        severity: 'medium',
        fix: 'Verify recording directory permissions and paths'
      }
    ];
    
    monitoringIssues.forEach(issue => {
      this.audioIssues.push(issue);
    });
    
    this.log('Added common call monitoring issues to checklist', 'info');
  }

  async generateDiagnosticReport() {
    this.log('📄 Generating diagnostic report...', 'debug');
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalIssues: this.audioIssues.length,
        highSeverityIssues: this.audioIssues.filter(i => i.severity === 'high').length,
        mediumSeverityIssues: this.audioIssues.filter(i => i.severity === 'medium').length,
        lowSeverityIssues: this.audioIssues.filter(i => i.severity === 'low').length
      },
      issues: this.audioIssues,
      diagnosticResults: this.results,
      recommendations: this.generateRecommendations(),
      nextSteps: this.generateNextSteps()
    };
    
    const reportPath = 'vicidial_audio_diagnostic_report.json';
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    this.log(`Diagnostic report saved to: ${reportPath}`, 'success');
    return report;
  }

  generateRecommendations() {
    const recommendations = [];
    
    if (this.audioIssues.some(i => i.issue === 'tts_generation')) {
      recommendations.push({
        priority: 1,
        action: 'Fix TTS Generation',
        description: 'Resolve Google Cloud TTS configuration issues first',
        steps: [
          'Verify Google Cloud credentials',
          'Check TTS API quota and billing',
          'Test TTS with simple text'
        ]
      });
    }
    
    if (this.audioIssues.some(i => i.issue === 'wrong_sample_rate' || i.issue === 'wrong_channels')) {
      recommendations.push({
        priority: 2,
        action: 'Fix Audio Format',
        description: 'Convert audio to Asterisk-compatible format',
        steps: [
          'Convert to 8000Hz sample rate',
          'Convert to mono (1 channel)',
          'Use GSM or WAV format'
        ]
      });
    }
    
    if (this.audioIssues.some(i => i.issue === 'asterisk_ami' || i.issue === 'vicidial_connection')) {
      recommendations.push({
        priority: 3,
        action: 'Fix Network Connectivity',
        description: 'Resolve connection issues to Vicidial/Asterisk',
        steps: [
          'Check firewall settings',
          'Verify server accessibility',
          'Test credentials'
        ]
      });
    }
    
    recommendations.push({
      priority: 4,
      action: 'Enable Debug Logging',
      description: 'Get more detailed information about the audio pipeline',
      steps: [
        'Enable Asterisk AMI debugging',
        'Check bot call logs',
        'Monitor Vicidial call recordings'
      ]
    });
    
    return recommendations;
  }

  generateNextSteps() {
    return [
      {
        step: 1,
        action: 'Test Audio Playback Manually',
        description: 'Use Asterisk CLI to test audio file playback',
        command: 'asterisk -rx "originate SIP/agent_extension application Playback /path/to/test/audio/file"'
      },
      {
        step: 2,
        action: 'Check Call Logs',
        description: 'Review detailed call logs for audio-related errors',
        location: '/var/log/asterisk/full'
      },
      {
        step: 3,
        action: 'Test with Simple Bot',
        description: 'Create a minimal bot with just a greeting to isolate issues',
        script: 'Hello. Testing audio.'
      },
      {
        step: 4,
        action: 'Verify Monitoring Setup',
        description: 'Ensure call monitoring is properly configured in Vicidial admin',
        location: 'Vicidial Admin > System Settings > Servers'
      }
    ];
  }

  async runFullDiagnosis() {
    console.log('🔍 VICIDIAL AUDIO DIAGNOSTIC TOOL');
    console.log('=====================================\n');
    
    this.log('Starting comprehensive audio diagnostics...', 'info');
    
    // Run all diagnostic checks
    await this.checkVicidialConnection();
    await this.checkAsteriskAMI();
    await this.checkAudioDirectories();
    
    const testAudioFile = await this.testTTSGeneration();
    if (testAudioFile) {
      await this.checkAudioFormat(testAudioFile);
    }
    
    await this.checkVicidialAudioPath();
    await this.checkCallMonitoring();
    
    // Generate and display report
    const report = await this.generateDiagnosticReport();
    
    console.log('\n' + '='.repeat(80));
    console.log('🎯 DIAGNOSTIC SUMMARY');
    console.log('='.repeat(80));
    console.log(`📊 Total Issues Found: ${report.summary.totalIssues}`);
    console.log(`🔴 High Priority: ${report.summary.highSeverityIssues}`);
    console.log(`🟡 Medium Priority: ${report.summary.mediumSeverityIssues}`);
    console.log(`🟢 Low Priority: ${report.summary.lowSeverityIssues}`);
    
    if (report.summary.totalIssues > 0) {
      console.log('\n🔧 TOP ISSUES TO FIX:');
      this.audioIssues
        .filter(i => i.severity === 'high')
        .slice(0, 3)
        .forEach((issue, index) => {
          console.log(`${index + 1}. ${issue.description}`);
          console.log(`   💡 Fix: ${issue.fix}\n`);
        });
    }
    
    console.log('📄 Complete report saved to: vicidial_audio_diagnostic_report.json');
    console.log('\n🎯 MOST LIKELY CAUSE:');
    
    if (this.audioIssues.some(i => i.issue === 'wrong_sample_rate')) {
      console.log('❌ AUDIO FORMAT ISSUE - Your TTS is generating audio at wrong sample rate');
      console.log('💡 SOLUTION: Configure TTS to generate 8000Hz mono audio');
    } else if (this.audioIssues.some(i => i.issue === 'tts_generation')) {
      console.log('❌ TTS GENERATION ISSUE - Bot cannot create audio files');
      console.log('💡 SOLUTION: Fix Google Cloud TTS configuration');
    } else if (this.audioIssues.some(i => i.issue === 'agent_not_logged_in')) {
      console.log('❌ AGENT SESSION ISSUE - Agent not properly logged into Vicidial');
      console.log('💡 SOLUTION: Ensure bot agent is logged in and active');
    } else {
      console.log('⚠️  CONFIGURATION ISSUE - Check Vicidial call monitoring settings');
      console.log('💡 SOLUTION: Enable call monitoring and verify audio codec compatibility');
    }
    
    return report;
  }
}

// CLI interface
if (require.main === module) {
  const audioDebugger = new VicidialAudioDebugger();
  audioDebugger.runFullDiagnosis().catch(error => {
    console.error('❌ Diagnostic failed:', error);
    process.exit(1);
  });
}

module.exports = VicidialAudioDebugger;
