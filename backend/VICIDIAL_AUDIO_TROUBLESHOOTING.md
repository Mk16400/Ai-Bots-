# Vicidial Audio Integration Troubleshooting Guide

## Overview
This guide addresses the common issues with bot audio not speaking and inability to listen in Vicidial calls.

## Key Issues Fixed

### 1. Audio Format Compatibility
**Problem**: Bot was generating MP3 audio, but Vicidial/Asterisk works better with WAV/ULAW formats.

**Solution**: 
- Changed default TTS encoding to LINEAR16 (WAV)
- Added automatic conversion to ULAW (μ-law) format for telephony
- Optimized audio settings for phone call clarity

### 2. Multiple Audio Injection Methods
**Problem**: Single audio injection method was failing.

**Solution**: Implemented 4 different audio injection methods:
1. **Vicidial MeetMe Conference** - Injects audio into conference rooms
2. **Vicidial Bridge** - Uses Asterisk bridge system
3. **Asterisk Originate** - Creates new channel for audio playback
4. **Direct Channel Playback** - Plays directly to agent's channel

### 3. Enhanced Call Information Detection
**Problem**: Couldn't find active call channels for audio injection.

**Solution**:
- Added real-time call info detection via AMI
- Fallback to standard Vicidial channel patterns
- Conference room detection for MeetMe integration

## Testing Your Audio Integration

### Step 1: Test the Enhanced Audio Endpoint
```bash
curl -X POST http://localhost:3001/api/test-bot-audio \
  -H "Content-Type: application/json" \
  -d '{"botId": "YOUR_BOT_ID", "callId": "test_call_123"}'
```

### Step 2: Check Audio File Generation
1. Check if audio files are created in `/backend/audio_output/`
2. Verify ULAW files are generated alongside WAV files
3. Confirm files are copied to Asterisk sounds directory

### Step 3: Monitor AMI Connection
Check logs for:
```
AudioBridgeService: Connected to Asterisk AMI
```

If not connected, verify:
- Asterisk AMI credentials in `audioBridgeService.js`
- Firewall settings for port 5038
- Asterisk AMI configuration

## Common Issues and Solutions

### Issue 1: "AMI not initialized" Error
**Cause**: Cannot connect to Asterisk Manager Interface

**Solutions**:
1. Check Asterisk is running: `systemctl status asterisk`
2. Verify AMI configuration in `/etc/asterisk/manager.conf`:
   ```
   [general]
   enabled = yes
   port = 5038
   bindaddr = 0.0.0.0

   [admin]
   secret = 1234
   deny=0.0.0.0/0.0.0.0
   permit=127.0.0.1/255.255.255.0
   read = all
   write = all
   ```
3. Restart Asterisk: `systemctl restart asterisk`

### Issue 2: "No active channel found" Error
**Cause**: Cannot detect agent's SIP channel

**Solutions**:
1. Verify agent is logged into Vicidial
2. Check agent has active call
3. Confirm SIP channel naming convention matches your setup
4. Update channel detection patterns in `getAgentCallInfo()`

### Issue 3: "Failed to prepare audio" Error  
**Cause**: Audio conversion issues

**Solutions**:
1. Install FFmpeg: `apt install ffmpeg`
2. Check audio directory permissions
3. Verify Google Cloud TTS is working
4. Test with simple text-to-speech first

### Issue 4: Audio Plays But Can't Be Heard
**Cause**: Audio not injected into correct call flow

**Solutions**:
1. Check Vicidial conference room setup
2. Verify MeetMe or ConfBridge configuration
3. Test with different injection methods
4. Check audio volume levels (volumeGainDb setting)

## Vicidial-Specific Configuration

### MeetMe Conference Setup
Ensure your Vicidial has proper conference room configuration in `/etc/asterisk/meetme.conf`:
```
[rooms]
; Conference rooms for Vicidial
conf => 8600000,8600999
```

### Asterisk Dialplan Integration
Add to `/etc/asterisk/extensions.conf`:
```
[default]
exten => s,1,NoOp(Bot Audio Playback)
exten => s,n,Playback(${ARG1})
exten => s,n,Hangup()
```

## Advanced Troubleshooting

### Enable Debug Logging
Add to your environment variables:
```
DEBUG_AUDIO=true
VICIDIAL_DEBUG=true
```

### Monitor Asterisk CLI
Connect to Asterisk CLI and monitor commands:
```bash
asterisk -rvvv
# Watch for originate commands and playback attempts
core set verbose 5
```

### Test Audio Files Manually
Test audio files directly in Asterisk:
```bash
# From Asterisk CLI
originate Local/s@default application Playback bot_audio_test
```

## Performance Optimization

### Audio Quality Settings
For better telephony audio quality:
- Sample Rate: 8000Hz
- Codec: ULAW (μ-law)
- Channels: Mono (1)
- Bit Rate: 64kbps

### TTS Optimization
```javascript
const ttsConfig = {
  speakingRate: 0.9,    // Slower for clarity
  pitch: 0.0,           // Neutral pitch
  volumeGainDb: 2.0,    // Boosted for phone calls
  audioEncoding: 'LINEAR16' // Best compatibility
};
```

## Integration with External Context (Asterisk Plugin)

Based on the provided external context about Asterisk Vosk integration, consider:

1. **EAGI Integration**: Use Extended AGI for real-time audio processing
2. **Stasis Applications**: Modern approach using ARI (Asterisk REST Interface)  
3. **Speech Recognition**: Integrate with Vosk for bidirectional communication

Example EAGI integration:
```python
# In your bot conversation flow
import agi
import websocket
import json

agi = agi.AGI()
# Connect to TTS/STT services
# Handle bidirectional audio streaming
```

## Testing Checklist

- [ ] AMI connection established
- [ ] Audio files generated in correct format
- [ ] Agent channel detection working
- [ ] MeetMe/conference room integration
- [ ] Audio injection methods tested
- [ ] Volume levels appropriate for telephony
- [ ] No audio playback conflicts
- [ ] Real-time call monitoring active

## Next Steps

1. Test the enhanced audio system with a real Vicidial call
2. Monitor logs for any remaining issues
3. Fine-tune audio injection method priorities
4. Consider implementing real-time STT for two-way conversation
5. Add monitoring dashboard for audio system health

## Support Information

For additional support:
- Check Asterisk logs: `/var/log/asterisk/messages`
- Monitor Vicidial logs: `/var/log/astguiclient/`
- Review AMI event logs for debugging
- Test with Asterisk's built-in audio files first
