# Bot Speaking Diagnostic Tools

This document explains how to use the diagnostic tools to troubleshoot why bots are not speaking during calls and why calls are dying.

## Problem Description

**Symptoms:**
- Bot does not speak during calls
- Calls eventually die/disconnect
- No audio is heard from the bot

**Potential Causes:**
- TTS (Text-to-Speech) service not working
- Audio bridge service unable to play audio to calls
- Bot assignments not properly configured
- AMI (Asterisk Manager Interface) connection issues
- STT (Speech-to-Text) service not responding
- Session timeouts causing premature call termination
- Agent activation/readiness issues

## Diagnostic Tools

### 1. Command Line Diagnostic

Run a comprehensive diagnostic from the command line:

```bash
cd D:\alphonic-bots\backend
node run-bot-diagnostic.js
```

This will:
- ✅ Test all critical bot speaking components
- 📊 Generate a detailed report with success/failure rates
- 🚨 Identify critical issues preventing bot speech
- 💡 Provide troubleshooting recommendations
- 📋 Save detailed results to a JSON file

### 2. API Endpoints

#### Comprehensive Diagnostic
```
GET /api/debug/bot-speaking-diagnostic
```

Returns detailed test results including:
- Bot assignments validation
- TTS service functionality
- Audio bridge service status
- STT connectivity
- Vicidial API connectivity
- Bot conversation flow simulation

#### Quick Status Check
```
GET /api/debug/bot-status-quick
```

Returns a quick overview:
- Number of active bots
- Number of active assignments
- TTS initialization status
- AMI connection status
- Overall system health

#### Environment Status
```
GET /api/debug/env-status
```

Shows environment variable configuration.

## Test Coverage

The diagnostic tests verify:

### 🤖 Bot Configuration
- ✅ Active bot assignments exist
- ✅ Bots have configured scripts
- ✅ Welcome messages can be extracted
- ✅ Bot-to-agent mappings are valid

### 🗣️ Text-to-Speech (TTS)
- ✅ Google Cloud TTS client initialization
- ✅ Audio generation from text
- ✅ Audio file creation and storage
- ✅ TTS configuration validation

### 🔊 Audio Delivery
- ✅ AMI connection to Asterisk
- ✅ Audio directory accessibility
- ✅ FFmpeg availability for audio conversion
- ✅ File permissions for audio operations

### 📞 Call Integration
- ✅ Vicidial API connectivity
- ✅ Agent status checking
- ✅ Bot conversation flow simulation
- ✅ Session timeout configuration

### 🎤 Speech Recognition
- ✅ Vosk STT server connectivity
- ✅ STT configuration validation

## Interpreting Results

### System Health Levels

**🟢 HEALTHY** (0 failures)
- All tests passed
- Bot should be able to speak during calls
- If still having issues, check network/Asterisk config

**🟡 WARNING** (1-2 failures)
- Minor issues detected
- May affect bot performance
- Review and address failed tests

**🔴 CRITICAL** (3+ failures)
- Major issues preventing bot speech
- Must address failed tests before bots will work

### Critical Tests

These tests are essential for bot speaking:
- `TTS_GENERATION` - Must pass for bot to generate speech
- `BOT_ASSIGNMENTS` - Must pass for bots to be activated
- `AMI_CONNECTION` - Must pass to deliver audio to calls
- `BOT_CONVERSATION_FLOW` - Must pass for proper bot interaction

## Common Issues and Solutions

### TTS Not Working
**Symptoms:** TTS_GENERATION test fails
**Solutions:**
- Check Google Cloud credentials
- Verify GOOGLE_APPLICATION_CREDENTIALS environment variable
- Test internet connectivity to Google Cloud
- Check Google Cloud TTS API quota/billing

### No Bot Assignments
**Symptoms:** BOT_ASSIGNMENTS test fails
**Solutions:**
- Create and activate bot assignments via the UI
- Ensure agents are logged in and available
- Verify bot-to-agent mappings are correct

### AMI Connection Issues
**Symptoms:** AMI_CONNECTION test fails
**Solutions:**
- Check Asterisk Manager Interface configuration
- Verify AMI credentials in environment variables
- Test network connectivity to Asterisk server
- Check firewall settings for port 5038

### Audio Directory Problems
**Symptoms:** AUDIO_DIRECTORY test fails
**Solutions:**
- Create the Vicidial audio directory
- Set proper file permissions
- Update VICIDIAL_AUDIO_DIR environment variable

### FFmpeg Missing
**Symptoms:** FFMPEG_AVAILABILITY test fails
**Solutions:**
- Install FFmpeg on the system
- Add FFmpeg to system PATH
- Verify FFmpeg can be executed from command line

## Manual Testing

### Test TTS Generation
```javascript
const ttsService = require('./services/ttsService');
const audioData = await ttsService.synthesizeSpeech('Hello, this is a test', {
  voice: 'en-US-Standard-A'
});
console.log(`Generated ${audioData.length} bytes of audio`);
```

### Test Bot Assignment
```javascript
const botAssignmentService = require('./services/botAssignmentService');
const assignments = Array.from(botAssignmentService.activeAssignments.values());
console.log(`Found ${assignments.length} active assignments`);
```

### Test Audio Bridge
```javascript
const audioBridgeService = require('./services/audioBridgeService');
console.log(`AMI Connected: ${audioBridgeService.ami && audioBridgeService.ami.connected}`);
```

## Monitoring and Logs

### Important Log Prefixes
- `[ENHANCED-BOT]` - Enhanced bot service activities
- `[AMI-CALL]` - Asterisk Manager Interface call events
- `[BOT-CALL]` - Bot call preparation and handling
- `[BOT-BRIDGE]` - Bot audio bridge operations

### Log Files to Check
- Application logs for TTS/STT errors
- Asterisk logs for AMI connection issues
- System logs for FFmpeg/file permission errors

## Next Steps

1. **Run the diagnostic** using `node run-bot-diagnostic.js`
2. **Address critical failures** identified in the report
3. **Retest** after making fixes
4. **Monitor logs** during actual call tests
5. **Contact support** if issues persist after addressing all diagnostic failures

## Support Information

For additional support:
- Check the diagnostic report for specific error messages
- Review application logs around call events
- Test individual components manually
- Verify all environment variables are set correctly
- Ensure all required services (Google Cloud, Asterisk, Vosk) are accessible
