#!/usr/bin/env python3

import asyncio
import websockets
import json
import wave
import os
import sys
import time
import uuid
import random
from pathlib import Path
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any

try:
    import vosk
    VOSK_AVAILABLE = True
except ImportError:
    VOSK_AVAILABLE = False
    print("Warning: Vosk not available, using mock responses")

class BotSession:
    """Represents a bot session with speech recognition capabilities"""
    
    def __init__(self, session_id: str, connection_id: str, websocket):
        self.session_id = session_id
        self.connection_id = connection_id
        self.websocket = websocket
        self.start_time = datetime.now(timezone.utc)
        self.status = 'initializing'
        self.recognizer = None
        self.audio_buffer = bytearray()
        self.is_listening = False
        self.transcript_buffer = []
        self.confidence_threshold = 0.5
        self.silence_timeout = 2.0  # seconds
        self.last_audio_time = time.time()
        self.partial_results = []
        self.final_results = []
        self.session_metadata = {}
        
    def to_dict(self):
        return {
            'sessionId': self.session_id,
            'connectionId': self.connection_id,
            'startTime': self.start_time.isoformat(),
            'status': self.status,
            'isListening': self.is_listening,
            'transcriptCount': len(self.final_results),
            'partialCount': len(self.partial_results),
            'bufferSize': len(self.audio_buffer),
            'metadata': self.session_metadata
        }

class VoskWebSocketServer:
    """Enhanced Vosk WebSocket server with bot session management"""
    
    def __init__(self, model_path="models/vosk-model-small-en-us-0.15", port=2700):
        self.model_path = Path(model_path)
        self.port = port
        self.model = None
        self.sample_rate = 16000
        
        # Bot session management
        self.bot_sessions: Dict[str, BotSession] = {}
        self.connections: Dict[str, Dict] = {}
        self.is_running = False
        
        # Statistics
        self.stats = {
            'total_connections': 0,
            'active_sessions': 0,
            'total_audio_processed': 0,
            'total_transcripts': 0,
            'start_time': datetime.now(timezone.utc)
        }
        
        self.load_model()
        
    def load_model(self):
        if not VOSK_AVAILABLE:
            print("[ROBOT] Vosk not available - using mock functionality for development")
            return
            
        if self.model_path.exists():
            try:
                print(f"[PACKAGE] Loading Vosk model from {self.model_path}")
                self.model = vosk.Model(str(self.model_path))
                print("[OK] Vosk model loaded successfully")
            except Exception as e:
                print(f"[ERROR] Error loading Vosk model: {e}")
                self.model = None
        else:
            print(f"[ERROR] Model not found at {self.model_path}")
            print("[DOWNLOAD] Download models from: https://alphacephei.com/vosk/models")
    
    def generate_connection_id(self) -> str:
        """Generate unique connection ID similar to Node.js implementation"""
        timestamp = int(time.time() * 1000)
        random_str = ''.join(random.choices('abcdefghijklmnopqrstuvwxyz0123456789', k=9))
        return f"vosk_{timestamp}_{random_str}"
    
    def generate_session_id(self) -> str:
        """Generate unique bot session ID"""
        return f"bot_{int(time.time() * 1000)}_{uuid.uuid4().hex[:8]}"
    
    async def create_bot_session(self, connection_id: str, websocket) -> BotSession:
        """Create a new bot session for the connection"""
        session_id = self.generate_session_id()
        bot_session = BotSession(session_id, connection_id, websocket)
        
        # Initialize recognizer if Vosk is available
        if VOSK_AVAILABLE and self.model:
            bot_session.recognizer = vosk.Recognizer(self.model, self.sample_rate)
            bot_session.status = 'active'
            print(f"[BRAIN] Vosk recognizer initialized for session: {session_id}")
        else:
            bot_session.status = 'mock'
            print(f"[ROBOT] Mock recognizer initialized for session: {session_id}")
            
        self.bot_sessions[session_id] = bot_session
        self.stats['active_sessions'] = len(self.bot_sessions)
        
        print(f"[BOARD] Created bot session: {session_id} for connection: {connection_id}")
        return bot_session
    
    async def cleanup_bot_session(self, session_id: str):
        """Clean up bot session resources"""
        if session_id in self.bot_sessions:
            bot_session = self.bot_sessions[session_id]
            
            # Free recognizer resources
            if bot_session.recognizer and VOSK_AVAILABLE:
                try:
                    # Note: Vosk Python API doesn't have explicit free() method
                    # Resources are cleaned up automatically
                    pass
                except Exception as e:
                    print(f"[WARN] Error cleaning up recognizer for {session_id}: {e}")
            
            bot_session.status = 'completed'
            del self.bot_sessions[session_id]
            self.stats['active_sessions'] = len(self.bot_sessions)
            
            print(f"[CLEAN] Cleaned up bot session: {session_id}")
    
    async def process_audio_data(self, bot_session: BotSession, audio_data: bytes) -> Optional[Dict]:
        """Process audio data and return recognition results"""
        try:
            if bot_session.recognizer and VOSK_AVAILABLE:
                # Real Vosk processing
                bot_session.last_audio_time = time.time()
                bot_session.audio_buffer.extend(audio_data)
                self.stats['total_audio_processed'] += len(audio_data)
                
                if bot_session.recognizer.AcceptWaveform(audio_data):
                    # Final result
                    result = json.loads(bot_session.recognizer.Result())
                    if result.get('text'):
                        final_result = {
                            "text": result['text'],
                            "confidence": result.get('confidence', 0.8),
                            "isFinal": True,
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                            "sessionId": bot_session.session_id,
                            "connectionId": bot_session.connection_id
                        }
                        
                        bot_session.final_results.append(final_result)
                        self.stats['total_transcripts'] += 1
                        
                        print(f"[FINAL] \"{result['text']}\" (conf: {result.get('confidence', 0.8):.2f}) - Session: {bot_session.session_id}")
                        return final_result
                else:
                    # Partial result
                    partial = json.loads(bot_session.recognizer.PartialResult())
                    if partial.get('partial'):
                        partial_result = {
                            "text": partial['partial'],
                            "confidence": 0.5,
                            "isFinal": False,
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                            "sessionId": bot_session.session_id,
                            "connectionId": bot_session.connection_id
                        }
                        
                        bot_session.partial_results.append(partial_result)
                        return partial_result
            else:
                # Mock processing for development
                if len(audio_data) > 1000:  # Only process substantial audio
                    mock_responses = [
                        "Hello, how can I help you today?",
                        "I'm interested in your services.",
                        "Can you tell me more about pricing?",
                        "Thank you for your time.",
                        "I would like to speak to a manager.",
                        "Yes, I understand.",
                        "No, thank you.",
                        "Can you repeat that please?"
                    ]
                    
                    # Simulate processing delay
                    await asyncio.sleep(random.uniform(0.3, 0.8))
                    
                    response = random.choice(mock_responses)
                    confidence = random.uniform(0.7, 0.95)
                    
                    mock_result = {
                        "text": response,
                        "confidence": confidence,
                        "isFinal": True,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "sessionId": bot_session.session_id,
                        "connectionId": bot_session.connection_id,
                        "mock": True
                    }
                    
                    bot_session.final_results.append(mock_result)
                    self.stats['total_transcripts'] += 1
                    
                    print(f"[MOCK] \"{response}\" (conf: {confidence:.2f}) - Session: {bot_session.session_id}")
                    return mock_result
                    
        except Exception as e:
            print(f"[ERROR] Error processing audio for session {bot_session.session_id}: {e}")
            return {
                "error": "Error processing audio data",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "sessionId": bot_session.session_id
            }
        
        return None
    
    async def handle_command(self, bot_session: BotSession, command: Dict) -> Optional[Dict]:
        """Handle JSON commands from client"""
        cmd_type = command.get('type')
        
        if cmd_type == 'ping':
            return {
                "type": "pong",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "sessionId": bot_session.session_id
            }
        elif cmd_type == 'start_listening':
            bot_session.is_listening = True
            print(f"[MIC] Started listening - Session: {bot_session.session_id}")
            return {
                "type": "listening_started",
                "sessionId": bot_session.session_id,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        elif cmd_type == 'stop_listening':
            bot_session.is_listening = False
            print(f"[STOP] Stopped listening - Session: {bot_session.session_id}")
            return {
                "type": "listening_stopped",
                "sessionId": bot_session.session_id,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        elif cmd_type == 'get_status':
            return {
                "type": "status",
                "session": bot_session.to_dict(),
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        elif cmd_type == 'get_transcripts':
            return {
                "type": "transcripts",
                "final": bot_session.final_results[-10:],  # Last 10 final results
                "partial": bot_session.partial_results[-5:],  # Last 5 partial results
                "sessionId": bot_session.session_id,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        
        return None
    
    async def handle_connection(self, websocket, path=None):
        """Handle WebSocket connection with enhanced bot session management"""
        connection_id = self.generate_connection_id()
        bot_session = None
        
        print(f"[CONN] New WebSocket connection: {connection_id}")
        self.stats['total_connections'] += 1
        
        try:
            # Create bot session
            bot_session = await self.create_bot_session(connection_id, websocket)
            
            # Store connection info
            self.connections[connection_id] = {
                'websocket': websocket,
                'session_id': bot_session.session_id,
                'connected': True,
                'start_time': datetime.now(timezone.utc)
            }
            
            # Send welcome message
            welcome_message = {
                "type": "welcome",
                "message": "Connected to Vosk WebSocket STT server",
                "connectionId": connection_id,
                "sessionId": bot_session.session_id,
                "voskAvailable": VOSK_AVAILABLE,
                "modelLoaded": self.model is not None,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "server_stats": {
                    "active_sessions": self.stats['active_sessions'],
                    "total_connections": self.stats['total_connections']
                }
            }
            
            await websocket.send(json.dumps(welcome_message))
            print(f"[HELLO] Sent welcome message to session: {bot_session.session_id}")
            
            # Handle messages
            async for message in websocket:
                if isinstance(message, bytes):
                    # Audio data received
                    result = await self.process_audio_data(bot_session, message)
                    if result:
                        await websocket.send(json.dumps(result))
                        
                else:
                    # Text message received (JSON command)
                    try:
                        command = json.loads(message)
                        response = await self.handle_command(bot_session, command)
                        if response:
                            await websocket.send(json.dumps(response))
                    except json.JSONDecodeError as e:
                        print(f"[WARN] Invalid JSON received from {connection_id}: {e}")
                        await websocket.send(json.dumps({
                            "error": "Invalid JSON format",
                            "timestamp": datetime.now(timezone.utc).isoformat()
                        }))
                        
        except websockets.exceptions.ConnectionClosed:
            print(f"[CONN] Connection {connection_id} closed gracefully")
        except Exception as e:
            print(f"[ERROR] Error in connection {connection_id}: {e}")
        finally:
            # Cleanup
            if bot_session:
                await self.cleanup_bot_session(bot_session.session_id)
            
            if connection_id in self.connections:
                del self.connections[connection_id]
                
            print(f"[CONN] Connection {connection_id} cleaned up")
            
    async def start_server(self):
        print(f"[START] Starting Vosk WebSocket server on ws://localhost:{self.port}")
        print(f"[INFO] Model path: {self.model_path}")
        print(f"[INFO] Vosk available: {VOSK_AVAILABLE}")
        print(f"[INFO] Model loaded: {self.model is not None}")
        
        # Create connection handler that properly handles the websockets.serve signature
        async def connection_handler(websocket):
            await self.handle_connection(websocket, None)
        
        server = await websockets.serve(
            connection_handler,
            "localhost",
            self.port
        )
        
        print(f"[READY] Server running! Connect to ws://localhost:{self.port}")
        print("Press Ctrl+C to stop the server")
        
        # Keep the server running
        await server.wait_closed()

def main():
    # Check if model exists
    model_path = "models/vosk-model-small-en-us-0.15"
    if not Path(model_path).exists():
        print(f"[ERROR] Model not found at {model_path}")
        print("Please download a Vosk model from https://alphacephei.com/vosk/models")
        print("Example:")
        print("  wget https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip")
        print("  unzip vosk-model-small-en-us-0.15.zip -d models/")
        
    # Create and start server
    server = VoskWebSocketServer(model_path, port=2700)
    
    try:
        asyncio.run(server.start_server())
    except KeyboardInterrupt:
        print("\n[STOP] Server stopped by user")
    except Exception as e:
        print(f"[ERROR] Server error: {e}")

if __name__ == "__main__":
    main()
