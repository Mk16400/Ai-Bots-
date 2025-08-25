#!/usr/bin/env python3

import argparse
import asyncio
import json
import logging
import os
import platform
import ssl
from pathlib import Path

import aiohttp
from aiohttp import web
from aiortc import RTCPeerConnection, RTCSessionDescription
from aiortc.contrib.media import MediaBlackhole, MediaRecorder, MediaRelay
from aiortc.contrib.signaling import BYE, add_signaling_arguments, create_signaling

import vosk

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("asr")

# Set model path - use the path from your backend .env
MODEL_PATH = "./backend/models/vosk-model-small-en-us-0.15"

# Global variables
model = None
relay = None
webcam = None


class VoskProcessor:
    def __init__(self, model_path):
        if not os.path.exists(model_path):
            logger.error(f"Model not found at {model_path}")
            raise FileNotFoundError(f"Model not found at {model_path}")
        
        logger.info(f"Loading Vosk model from {model_path}")
        self.model = vosk.Model(model_path)
        self.rec = vosk.KaldiRecognizer(self.model, 16000)
        logger.info("Vosk model loaded successfully")

    def process_audio(self, audio_data):
        """Process audio data and return recognition result"""
        if self.rec.AcceptWaveform(audio_data):
            result = json.loads(self.rec.Result())
            return result.get('text', '')
        else:
            partial = json.loads(self.rec.PartialResult())
            return partial.get('partial', '')


class AudioReceiver:
    def __init__(self):
        self.vosk_processor = None
        try:
            self.vosk_processor = VoskProcessor(MODEL_PATH)
        except Exception as e:
            logger.error(f"Failed to initialize Vosk processor: {e}")

    async def on_track(self, track, pc):
        logger.info(f"Track {track.kind} received")
        
        if track.kind == "audio":
            logger.info("Audio track received, starting processing")
            
            async for frame in track:
                if self.vosk_processor:
                    try:
                        # Convert audio frame to bytes
                        audio_bytes = frame.to_ndarray().tobytes()
                        
                        # Process with Vosk
                        result = self.vosk_processor.process_audio(audio_bytes)
                        
                        if result:
                            logger.info(f"Recognition result: {result}")
                            
                    except Exception as e:
                        logger.error(f"Error processing audio: {e}")


async def index(request):
    """Serve the main HTML page"""
    content = """
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Vosk WebRTC ASR</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        button { padding: 10px 20px; margin: 10px; font-size: 16px; }
        #status { margin: 20px 0; padding: 10px; background: #f0f0f0; }
        #results { margin: 20px 0; padding: 10px; background: #e8f4f8; min-height: 100px; }
    </style>
</head>
<body>
    <h1>Vosk WebRTC Speech Recognition</h1>
    <div id="status">Status: Ready</div>
    
    <button id="start">Start Recording</button>
    <button id="stop">Stop Recording</button>
    
    <div id="results">
        <h3>Recognition Results:</h3>
        <div id="transcript"></div>
    </div>

    <script>
        let pc = null;
        let localStream = null;

        const statusEl = document.getElementById('status');
        const transcriptEl = document.getElementById('transcript');
        const startBtn = document.getElementById('start');
        const stopBtn = document.getElementById('stop');

        function updateStatus(message) {
            statusEl.textContent = 'Status: ' + message;
            console.log(message);
        }

        async function startRecording() {
            try {
                updateStatus('Requesting microphone access...');
                
                localStream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        sampleRate: 16000,
                        channelCount: 1,
                        echoCancellation: true,
                        noiseSuppression: true
                    }
                });

                updateStatus('Creating WebRTC connection...');
                
                pc = new RTCPeerConnection({
                    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
                });

                // Add audio track
                localStream.getAudioTracks().forEach(track => {
                    pc.addTrack(track, localStream);
                });

                // Create and send offer
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);

                const response = await fetch('/offer', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        sdp: offer.sdp,
                        type: offer.type,
                    }),
                });

                const answer = await response.json();
                await pc.setRemoteDescription(answer);

                updateStatus('Recording started - speak now!');
                startBtn.disabled = true;
                stopBtn.disabled = false;

            } catch (error) {
                updateStatus('Error: ' + error.message);
                console.error('Error starting recording:', error);
            }
        }

        async function stopRecording() {
            if (pc) {
                pc.close();
                pc = null;
            }
            
            if (localStream) {
                localStream.getTracks().forEach(track => track.stop());
                localStream = null;
            }

            updateStatus('Recording stopped');
            startBtn.disabled = false;
            stopBtn.disabled = true;
        }

        startBtn.onclick = startRecording;
        stopBtn.onclick = stopRecording;

        // Initially disable stop button
        stopBtn.disabled = true;
    </script>
</body>
</html>
    """
    return web.Response(content_type="text/html", text=content)


async def offer(request):
    """Handle WebRTC offer"""
    params = await request.json()
    offer = RTCSessionDescription(sdp=params["sdp"], type=params["type"])

    pc = RTCPeerConnection()
    pcs = request.app["pcs"]
    pcs.add(pc)

    receiver = AudioReceiver()

    @pc.on("track")
    async def on_track(track):
        logger.info(f"Track {track.kind} received")
        await receiver.on_track(track, pc)

    @pc.on("connectionstatechange")
    async def on_connectionstatechange():
        logger.info(f"Connection state: {pc.connectionState}")
        if pc.connectionState == "failed":
            await pc.close()
            pcs.discard(pc)

    # Set remote description and create answer
    await pc.setRemoteDescription(offer)
    answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)

    return web.json_response({
        "sdp": pc.localDescription.sdp,
        "type": pc.localDescription.type
    })


async def on_shutdown(app):
    """Cleanup on shutdown"""
    coros = [pc.close() for pc in app["pcs"]]
    await asyncio.gather(*coros)


def main():
    parser = argparse.ArgumentParser(description="Vosk WebRTC ASR Server")
    parser.add_argument("--host", default="localhost", help="Host to bind to")
    parser.add_argument("--port", type=int, default=2700, help="Port to bind to")
    parser.add_argument("--model", default=MODEL_PATH, help="Path to Vosk model")
    args = parser.parse_args()

    # Check if model exists
    if not os.path.exists(args.model):
        logger.error(f"Model not found at {args.model}")
        return 1

    # Create app
    app = web.Application()
    app["pcs"] = set()
    app.on_shutdown.append(on_shutdown)

    # Routes
    app.router.add_get("/", index)
    app.router.add_post("/offer", offer)

    # SSL context for HTTPS (if certificates are provided)
    ssl_context = None
    cert_file = os.environ.get("VOSK_CERT_FILE")
    key_file = os.environ.get("VOSK_KEY_FILE")
    
    if cert_file and key_file:
        ssl_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ssl_context.load_cert_chain(cert_file, key_file)
        logger.info("SSL enabled")
    else:
        logger.info("Running without SSL (HTTP only)")

    logger.info(f"Starting Vosk WebRTC ASR server on {args.host}:{args.port}")
    logger.info(f"Using model: {args.model}")
    
    if ssl_context:
        logger.info(f"Open https://{args.host}:{args.port} in your browser")
    else:
        logger.info(f"Open http://{args.host}:{args.port} in your browser")

    web.run_app(app, host=args.host, port=args.port, ssl_context=ssl_context)


if __name__ == "__main__":
    main()
