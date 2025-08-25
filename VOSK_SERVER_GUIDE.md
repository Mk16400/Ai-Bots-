# Vosk WebRTC Server Setup and Testing Guide

## ✅ Setup Complete!

Your Vosk WebRTC server has been successfully set up with:
- ✅ Python virtual environment (`vosk-env`)
- ✅ All required dependencies installed
- ✅ Vosk model properly configured
- ✅ WebRTC server implementation ready
- ✅ All tests passed

## 🚀 Quick Start

### Option 1: Using the Startup Script (Recommended)
```bash
# Double-click or run from command line:
start_vosk_server.bat
```

### Option 2: Manual Startup
```bash
# Activate virtual environment
vosk-env\Scripts\activate.bat

# Start the server
python asr_server_webrtc.py --host localhost --port 2700
```

## 🌐 Testing the Server

1. **Start the server** using one of the methods above
2. **Open your browser** and go to: http://localhost:2700
3. **Allow microphone access** when prompted
4. **Click "Start Recording"** and speak into your microphone
5. **View real-time transcription** in the results area

## 🔧 Server Configuration

### Default Settings
- **Host**: localhost
- **Port**: 2700
- **Model**: ./backend/models/vosk-model-small-en-us-0.15

### Custom Configuration
```bash
python asr_server_webrtc.py --host 0.0.0.0 --port 3000 --model /path/to/model
```

### Environment Variables for HTTPS (Optional)
```bash
set VOSK_CERT_FILE=path/to/cert.pem
set VOSK_KEY_FILE=path/to/key.pem
python asr_server_webrtc.py
```

## 🔍 Testing and Validation

### Run All Tests
```bash
# Activate virtual environment first
vosk-env\Scripts\activate.bat

# Run comprehensive tests
python test_vosk_server.py
```

### Manual Testing Checklist
- [ ] Server starts without errors
- [ ] Web interface loads at http://localhost:2700
- [ ] Microphone permission granted
- [ ] WebRTC connection established
- [ ] Audio is being processed
- [ ] Speech recognition results appear

## 🐛 Troubleshooting

### Common Issues

#### 1. Virtual Environment Issues
```bash
# If activation fails, recreate the environment
rmdir /s vosk-env
python -m venv vosk-env
vosk-env\Scripts\activate.bat
pip install aiortc aiohttp vosk srt cffi requests tqdm websockets
```

#### 2. Model Loading Issues
- Ensure model exists at: `./backend/models/vosk-model-small-en-us-0.15`
- Check that all model files are present (run `python test_vosk_server.py`)

#### 3. Port Already in Use
```bash
# Use a different port
python asr_server_webrtc.py --port 2701
```

#### 4. WebRTC Connection Issues
- Ensure you're using `localhost` or HTTPS for remote access
- Check firewall settings
- Verify microphone permissions in browser

## 📊 Performance Notes

- **Model**: Small English model (~40MB)
- **Latency**: Real-time processing
- **Accuracy**: Good for general speech
- **Supported**: 16kHz audio, English language

## 🔗 Integration with Your Backend

Your Node.js backend should now be able to connect to the Vosk server at:
- **WebSocket URL**: `ws://localhost:2700` (if implementing WebSocket client)
- **HTTP API**: `http://localhost:2700` (for WebRTC offers)

## 📝 Server Logs

The server provides detailed logging:
- Model loading progress
- WebRTC connection status
- Audio processing results
- Error messages and debugging info

## 🔄 Next Steps

1. **Start the Vosk server**: `start_vosk_server.bat`
2. **Start your Node.js backend**: `npm start` (in backend directory)
3. **Test the integration** between both services
4. **Monitor logs** from both servers for any integration issues

## 💡 Advanced Usage

### Custom Audio Parameters
The web interface is configured for:
- Sample Rate: 16kHz
- Channels: Mono (1)
- Echo Cancellation: Enabled
- Noise Suppression: Enabled

### Adding More Languages
Download additional models from https://alphacephei.com/vosk/models and update the model path.

---

## ✨ Status: Ready for Production

Your Vosk WebRTC server is now fully functional and ready to provide real-time speech recognition for your Alphonic Bots system!
