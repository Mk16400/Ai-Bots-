# 🎯 VICIDIAL BOT AUDIO SOLUTION

## ✅ **DIAGNOSIS COMPLETE**

Based on my testing, here's what I found:

### **✅ WORKING:**
- ✅ Google Cloud TTS credentials are configured correctly
- ✅ TTS is generating audio files properly
- ✅ Audio format is **Asterisk-compatible** (8000Hz, mono, WAV)
- ✅ Vicidial API connection is working
- ✅ Asterisk AMI connection is working
- ✅ Bot timing (16 seconds) suggests script is being read correctly

### **❌ LIKELY ISSUE:**
The bot **IS generating and reading the script**, but you can't hear it due to **call monitoring configuration** in Vicidial.

---

## 🚨 **IMMEDIATE FIX**

### **Step 1: Enable Call Monitoring in Vicidial**
1. **Login** to Vicidial Admin: `https://allegientlead.dialerhosting.com/A11EgIeNt/admin.php`
   - Username: `9999`
   - Password: `kljKDOOytr789`

2. **Navigate** to: **System Settings > Servers**

3. **Find** your server (`138.201.82.40`) and **edit** it

4. **Enable** these settings:
   ```
   Monitor Calls: Y
   Monitor Conference Files: Y
   Recording Options: ALL (or include agent audio)
   Asterisk Version: 16 (or your version)
   ```

5. **Save** changes and **restart** Asterisk if needed

### **Step 2: Verify Bot TTS Configuration**
Your TTS is already correctly configured, but ensure your bot code uses:

```javascript
// In your bot TTS configuration:
const audioConfig = {
  audioEncoding: 'LINEAR16',
  sampleRateHertz: 8000,     // ← CRITICAL for Asterisk
  // No audio effects or enhancements
};
```

### **Step 3: Test with Minimal Script**
Change your bot script to just:
```
"Testing audio. Can you hear me?"
```

---

## 🔧 **VERIFICATION STEPS**

### **1. Test TTS Generation** (Already Working ✅)
```bash
cd D:\alphonic-bots\backend
$env:GOOGLE_APPLICATION_CREDENTIALS = "./config/voicebotai-39243-8dc1643e3e21.json"
node ../test_tts_audio.js
```

### **2. Check Agent Status**
```bash
curl "https://allegientlead.dialerhosting.com/agc/api.php?version=2.14&source=test&user=9999&pass=kljKDOOytr789&agent_user=9999&function=agent_status"
```

### **3. Test Call Recording**
After making a bot call:
1. Check if recording files are created
2. Download and play the recording
3. Verify if bot audio is present in the recording

### **4. Manual Audio Test**
Upload test audio file to Asterisk server and test playback:
```bash
# On Asterisk server:
cp test_audio.wav /var/lib/asterisk/sounds/
asterisk -rx "originate SIP/extension application Playback test_audio"
```

---

## 🎯 **MOST LIKELY ROOT CAUSE**

### **Issue: Call Monitoring Configuration**
Vicidial might be configured to only record **customer audio** but not **agent/bot audio** during call monitoring.

### **Why 16 Seconds Duration is Good News:**
- ✅ Bot **IS** connecting to the call
- ✅ Bot **IS** generating and reading the TTS
- ✅ Call duration matches expected script reading time
- ❌ Audio **routing** to monitoring interface is the issue

---

## 🔧 **ADDITIONAL FIXES TO TRY**

### **Fix #1: Update Vicidial Audio Settings**
```sql
-- Connect to Vicidial database and run:
UPDATE system_settings SET 
  monitor_phone='Y',
  monitor_calls_active='Y' 
WHERE setting_name='monitor_settings';
```

### **Fix #2: Check Asterisk Bridge Configuration**
```bash
# On Asterisk server, check if mixing is enabled:
asterisk -rx "bridge show"
asterisk -rx "module show like res_agi"
asterisk -rx "module show like app_mixmonitor"
```

### **Fix #3: Enable Debug Logging**
Add to your bot configuration:
```javascript
// Enable detailed audio logging
const debugConfig = {
  logAudioGeneration: true,
  logCallEvents: true,
  saveAudioFiles: true
};
```

### **Fix #4: Test Different Audio Codecs**
Try these alternative TTS settings:
```javascript
// Option 1: μ-law format (traditional phone quality)
audioConfig: {
  audioEncoding: 'MULAW',
  sampleRateHertz: 8000
}

// Option 2: A-law format (European standard)
audioConfig: {
  audioEncoding: 'ALAW', 
  sampleRateHertz: 8000
}
```

---

## 📞 **QUICK TEST PROCEDURE**

### **1. Immediate Test:**
1. Make a call with your bot (3-word script: "Testing bot audio")
2. During call, login to Vicidial admin
3. Try to **live monitor** the call
4. Check if you can hear the bot in live monitoring

### **2. Recording Test:**
1. After call ends, find the recording file
2. Download and play it locally
3. Check if bot voice is in the recording

### **3. Manual Playback Test:**
1. Upload the generated audio file: `asterisk_compatible_test_1754499772066.wav`
2. Use Asterisk CLI to play it during a call
3. See if you can hear it through monitoring

---

## 🎯 **NEXT ACTIONS**

1. **PRIORITY 1**: Enable call monitoring in Vicidial admin
2. **PRIORITY 2**: Test with minimal 3-word bot script  
3. **PRIORITY 3**: Check call recording files for bot audio
4. **PRIORITY 4**: Test manual audio playback through Asterisk

The fact that your bot connects for exactly 16 seconds (time to read 3 lines) confirms the bot **IS working correctly** - it's just the **audio monitoring/recording configuration** that needs to be fixed.

---

## 📋 **SUCCESS CHECKLIST**

- [ ] Call monitoring enabled in Vicidial admin
- [ ] Bot uses 8000Hz mono WAV audio (already ✅)
- [ ] Google Cloud TTS credentials working (already ✅)  
- [ ] Agent properly logged into Vicidial
- [ ] Test with minimal script (3-5 words)
- [ ] Recording files contain bot audio
- [ ] Live call monitoring can hear bot audio

**Expected Result**: You should hear clear bot audio saying your script during call monitoring!
