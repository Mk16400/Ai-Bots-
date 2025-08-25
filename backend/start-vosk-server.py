#!/usr/bin/env python3

"""
Vosk WebRTC ASR Server Starter

This script starts the Vosk speech-to-text server that the bot system
uses for processing customer audio during calls.

Based on: https://github.com/alphacep/vosk-server
"""

import asyncio
import json
import logging
import os
import pathlib
import sys
import websockets
from aiohttp import web, web_request
from aiohttp.web_ws import WSMsgType
import vosk
import aiohttp_cors

# Fix Windows encoding issues
if sys.platform == "win32":
    import codecs
    sys.stdout = codecs.getwriter("utf-8")(sys.stdout.detach())
    sys.stderr = codecs.getwriter("utf-8")(sys.stderr.detach())

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class VoskSTTServer:
    def __init__(self):
        self.model_path = self.find_model_path()
        self.port = int(os.environ.get('VOSK_PORT', '2700'))
        self.host = os.environ.get('VOSK_HOST', 'localhost')
        self.model = None
        self.app = None
        
    def find_model_path(self):
        """Find the Vosk model directory"""
        possible_paths = [
            './models/vosk-model-small-en-us-0.15',
            './vosk-model-small-en-us-0.15',
            '../models/vosk-model-small-en-us-0.15',
            'models\\vosk-model-small-en-us-0.15',
            'vosk-model-small-en-us-0.15',
        ]
        
        for path in possible_paths:
            if os.path.exists(path):
                logger.info(f"Found Vosk model at: {path}")
                return path
        
        # If no model found, provide download instructions
        logger.error("No Vosk model found!")
        logger.error("Please download a model from: https://alphacephei.com/vosk/models")
        logger.error("Example: wget https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip")
        logger.error("Then extract it to ./models/ directory")
        sys.exit(1)
        
    def load_model(self):
        """Load the Vosk model"""
        try:
            logger.info(f"Loading Vosk model from: {self.model_path}")
            self.model = vosk.Model(self.model_path)
            logger.info("Vosk model loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load model: {e}")
            sys.exit(1)
    
    async def websocket_handler(self, request):
        """Handle WebSocket connections for speech recognition"""
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        
        logger.info("New WebSocket connection established")
        
        try:
            # Create recognizer for this connection
            rec = vosk.KaldiRecognizer(self.model, 16000)
            
            await ws.send_str(json.dumps({
                'status': 'ready',
                'message': 'Vosk STT server ready for audio'
            }))
            
            async for msg in ws:
                if msg.type == WSMsgType.BINARY:
                    # Process audio data
                    try:
                        if rec.AcceptWaveform(msg.data):
                            # Final result
                            result = json.loads(rec.Result())
                            if result.get('text', '').strip():
                                await ws.send_str(json.dumps({
                                    'type': 'final',
                                    'text': result['text']
                                }))
                        else:
                            # Partial result
                            result = json.loads(rec.PartialResult())
                            if result.get('partial', '').strip():
                                await ws.send_str(json.dumps({
                                    'type': 'partial',
                                    'text': result['partial']
                                }))
                    except Exception as e:
                        logger.error(f"Error processing audio: {e}")
                        await ws.send_str(json.dumps({
                            'type': 'error',
                            'message': str(e)
                        }))
                
                elif msg.type == WSMsgType.TEXT:
                    # Handle text commands
                    try:
                        data = json.loads(msg.data)
                        if data.get('command') == 'ping':
                            await ws.send_str(json.dumps({
                                'type': 'pong',
                                'timestamp': data.get('timestamp')
                            }))
                    except json.JSONDecodeError:
                        pass
                
                elif msg.type == WSMsgType.ERROR:
                    logger.error(f"WebSocket error: {ws.exception()}")
        
        except Exception as e:
            logger.error(f"WebSocket handler error: {e}")
        
        finally:
            logger.info("WebSocket connection closed")
        
        return ws
    
    async def health_handler(self, request):
        """Health check endpoint"""
        return web.json_response({
            'status': 'healthy',
            'service': 'Vosk STT Server',
            'model_path': self.model_path,
            'port': self.port
        })
    
    async def info_handler(self, request):
        """Info endpoint"""
        return web.Response(
            text="""
            <html>
            <head><title>Vosk STT Server</title></head>
            <body>
                <h1>Vosk Speech-to-Text Server</h1>
                <p><strong>Status:</strong> Running</p>
                <p><strong>Port:</strong> {port}</p>
                <p><strong>Model:</strong> {model}</p>
                <p><strong>WebSocket URL:</strong> ws://{host}:{port}/</p>
                <hr>
                <p>This server processes audio for bot speech recognition.</p>
            </body>
            </html>
            """.format(port=self.port, model=self.model_path, host=self.host),
            content_type='text/html'
        )
    
    def create_app(self):
        """Create the web application"""
        self.app = web.Application()
        
        # Setup CORS
        cors = aiohttp_cors.setup(self.app, defaults={
            "*": aiohttp_cors.ResourceOptions(
                allow_credentials=True,
                expose_headers="*",
                allow_headers="*",
                allow_methods="*"
            )
        })
        
        # Add routes
        self.app.router.add_get('/', self.websocket_handler)
        self.app.router.add_get('/health', self.health_handler)
        self.app.router.add_get('/info', self.info_handler)
        
        # Add CORS to routes
        for route in list(self.app.router.routes()):
            cors.add(route)
        
        return self.app
    
    async def start_server(self):
        """Start the Vosk STT server"""
        logger.info(f"Starting Vosk STT server on {self.host}:{self.port}")
        
        # Load model
        self.load_model()
        
        # Create app
        self.create_app()
        
        # Start server
        runner = web.AppRunner(self.app)
        await runner.setup()
        
        site = web.TCPSite(runner, self.host, self.port)
        await site.start()
        
        logger.info(f"Vosk STT server started successfully!")
        logger.info(f"WebSocket URL: ws://{self.host}:{self.port}/")
        logger.info(f"Health check: http://{self.host}:{self.port}/health")
        logger.info(f"Info page: http://{self.host}:{self.port}/info")
        
        return runner

def main():
    """Main entry point"""
    print("VOSK STT SERVER")
    print("================")
    print()
    
    try:
        # Create and start server
        server = VoskSTTServer()
        
        async def run_server():
            runner = await server.start_server()
            
            # Keep running
            try:
                while True:
                    await asyncio.sleep(1)
            except KeyboardInterrupt:
                logger.info("Received interrupt, shutting down...")
                await runner.cleanup()
        
        # Run the server
        asyncio.run(run_server())
        
    except KeyboardInterrupt:
        logger.info("Server stopped by user")
    except Exception as e:
        logger.error(f"Server failed to start: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
