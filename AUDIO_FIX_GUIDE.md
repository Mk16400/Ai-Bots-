# 🎯 VICIDIAL BOT AUDIO FIX GUIDE

## 🚨 IMMEDIATE SOLUTIONS FOR YOUR ISSUE

Based on your description (bot connects for 16 seconds but no audio heard), here are the **most likely causes** and **fixes**:

### 🔴 **PROBLEM 1: TTS Audio Format (MOST LIKELY)**
Your TTS is probably generating audio in the wrong format for Asterisk/Vicidial.

**❌ Common Wrong Settings:**
- Sample Rate: 22050Hz, 44100Hz, or 48000Hz 
- Channels: Stereo (2 channels)
- Format: MP3 or high-quality WAV

**✅ Correct Asterisk Settings:**
- Sample Rate: **8000Hz** (mandatory)
- Channels: **Mono (1 channel)** (mandatory)
- Format: **WAV** or **GSM**

**🔧 IMMEDIATE FIX:**
```javascript
// In your TTS configuration, use these settings:
audioConfig: {
  audioEncoding: 'LINEAR16',
  sampleRateHertz: 8000,  // ← Critical: Must be 8000Hz
}
```

### 🔴 **PROBLEM 2: Google Cloud TTS Not Configured**
Your diagnostic shows TTS generation is failing.

**🔧 IMMEDIATE FIX:**
1. Copy your Google Cloud credentials file to `./backend/config/`
2. Update `.env` file:
```bash
GOOGLE_APPLICATION_CREDENTIALS=./config/voicebotai-39243-8dc1643e3e21.json
```

### 🔴 **PROBLEM 3: Call Monitoring Disabled**
Vicidial might not be configured to let you hear the bot audio.

**🔧 IMMEDIATE FIX:**
1. Login to Vicidial Admin: `https://allegientlead.dialerhosting.com/A11EgIeNt/admin.php`
2. Go to: **System Settings > Servers**
3. Find your server and enable: **Call Monitoring = Y**
4. Set **Recording Options** to include agent audio

---

## 🎯 **STEP-BY-STEP SOLUTION**

### **Step 1: Test TTS Generation**
```bash
cd D:\alphonic-bots\backend
node -e "
const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
const fs = require('fs');

const client = new TextToSpeechClient();

const request = {
  input: { text: 'Hello, this is a test.' },
  voice: { languageCode: 'en-US', name: 'en-US-Standard-A' },
  audioConfig: {
    audioEncoding: 'LINEAR16',
    sampleRateHertz: 8000  // ← Critical for Asterisk
  }
};

client.synthesizeSpeech(request).then(([response]) => {
  fs.writeFileSync('test_audio.wav', response.audioContent, 'binary');
  console.log('✅ TTS test successful - audio saved to test_audio.wav');
}).catch(err => {
  console.error('❌ TTS failed:', err.message);
});
"
```

### **Step 2: Check Audio Format**
If you have ffmpeg installed:
```bash
ffprobe -v quiet -print_format json -show_streams test_audio.wav
```

Look for:
- `"sample_rate": "8000"`
- `"channels": 1`

### **Step 3: Test Bot with Simple Script**
Create a minimal bot with just:
```
"Hello. Testing audio. Can you hear me?"
```

### **Step 4: Check Vicidial Call Recording**
1. Make a test call with your bot
2. After the call, check if a recording file was created
3. Play the recording to see if bot audio is present

---

## 🔥 **MOST COMMON FIXES**

### **Fix #1: Update TTS Configuration**
In your bot creation code, ensure:
```javascript
const audioConfig = {
  audioEncoding: 'LINEAR16',
  sampleRateHertz: 8000,      // Must be 8000 for Asterisk
  effectsProfileId: []        // Remove any audio effects
};
```

### **Fix #2: Enable Vicidial Monitoring**
```sql
-- Run this SQL query in your Vicidial database:
UPDATE servers SET 
  monitor_conf_files='Y',
  monitor_calls='Y',
  asterisk_version='16'
WHERE server_ip='138.201.82.40';
```

### **Fix #3: Check Asterisk Audio Modules**
SSH to your Asterisk server and run:
```bash
asterisk -rx "module show like res_musiconhold"
asterisk -rx "module show like app_mixmonitor"
asterisk -rx "module show like chan_sip"
```

All should show "Running".

---

## 🎯 **QUICK TEST METHOD**

### **Manual Audio Test:**
1. Create a test WAV file at 8000Hz mono
2. Upload it to your Asterisk server: `/var/lib/asterisk/sounds/`
3. Test playback using Asterisk CLI:
```bash
asterisk -rx "originate Local/s@test-context extension s@test-playback"
```

### **Bot Integration Test:**
1. Reduce your bot script to: `"Testing audio"`
2. Enable debug logging in your bot
3. Make a test call and check logs for:
   - TTS generation success
   - Audio file creation
   - Audio streaming to call

---

## 🚨 **EMERGENCY WORKAROUND**

If TTS is completely broken, use pre-recorded audio files:

1. **Record audio files** at 8000Hz mono WAV format
2. **Upload** to `/var/lib/asterisk/sounds/`
3. **Use Asterisk Playback()** instead of TTS:
```javascript
// Instead of TTS, use:
const audioFile = 'custom_greeting'; // No .wav extension
await playAsteriskFile(audioFile);
```

---

## 📞 **DEBUGGING COMMANDS**

### **Check if agent is logged in:**
```bash
curl "https://allegientlead.dialerhosting.com/agc/api.php?version=2.14&source=test&user=9999&pass=kljKDOOytr789&agent_user=9999&function=agent_status"
```

### **Check active calls:**
```bash
asterisk -rx "core show calls"
```

### **Monitor call in real-time:**
```bash
asterisk -rx "core show channel <CHANNEL_NAME>"
```

---

## 💡 **NEXT STEPS**

1. **First**: Fix TTS audio format (8000Hz mono)
2. **Second**: Verify Google Cloud credentials
3. **Third**: Test with simple 3-word script
4. **Fourth**: Enable call monitoring in Vicidial
5. **Fifth**: Check Asterisk audio modules

The 16-second duration suggests your bot IS working, it's just the **audio format compatibility** that's the issue.

---

## 📋 **CHECKLIST**

- [ ] TTS generates 8000Hz mono WAV files
- [ ] Google Cloud credentials configured
- [ ] Bot script is simple (under 10 words)
- [ ] Vicidial call monitoring enabled
- [ ] Agent properly logged into Vicidial
- [ ] Asterisk audio modules loaded
- [ ] Test audio file playback works manually
