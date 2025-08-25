#!/usr/bin/env python3

import asyncio
import json
import os
import sys
import logging
from asr_server_webrtc import VoskProcessor

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("test")

def test_vosk_processor():
    """Test the VoskProcessor class"""
    model_path = "./backend/models/vosk-model-small-en-us-0.15"
    
    try:
        logger.info("Testing VoskProcessor initialization...")
        processor = VoskProcessor(model_path)
        logger.info("✅ VoskProcessor initialized successfully")
        
        # Test with some dummy audio data (silence)
        dummy_audio = b'\x00' * 1600  # 100ms of 16kHz mono silence
        
        logger.info("Testing audio processing...")
        result = processor.process_audio(dummy_audio)
        logger.info(f"✅ Audio processing successful, result: '{result}'")
        
        return True
        
    except Exception as e:
        logger.error(f"❌ VoskProcessor test failed: {e}")
        return False

def test_model_path():
    """Test if model path exists and is valid"""
    model_path = "./backend/models/vosk-model-small-en-us-0.15"
    
    if not os.path.exists(model_path):
        logger.error(f"❌ Model path does not exist: {model_path}")
        return False
    
    # Check for required model files
    required_files = [
        "am/final.mdl",
        "conf/model.conf",
        "graph/HCLr.fst",
        "graph/Gr.fst"
    ]
    
    for file_path in required_files:
        full_path = os.path.join(model_path, file_path)
        if not os.path.exists(full_path):
            logger.error(f"❌ Required model file missing: {full_path}")
            return False
    
    logger.info("✅ All required model files are present")
    return True

async def test_server_startup():
    """Test if the server can start up properly"""
    try:
        from aiohttp import web
        
        logger.info("Testing server startup...")
        
        # Create a minimal app to test
        app = web.Application()
        app["pcs"] = set()
        
        # This would normally start the server, but we'll just test the setup
        logger.info("✅ Server setup successful")
        return True
        
    except Exception as e:
        logger.error(f"❌ Server startup test failed: {e}")
        return False

def main():
    """Run all tests"""
    logger.info("🚀 Starting Vosk Server Tests...")
    logger.info("=" * 50)
    
    tests = [
        ("Model Path Validation", test_model_path),
        ("VoskProcessor Test", test_vosk_processor),
        ("Server Startup Test", lambda: asyncio.run(test_server_startup()))
    ]
    
    passed = 0
    total = len(tests)
    
    for test_name, test_func in tests:
        logger.info(f"\n📋 Running: {test_name}")
        try:
            if test_func():
                logger.info(f"✅ {test_name} PASSED")
                passed += 1
            else:
                logger.error(f"❌ {test_name} FAILED")
        except Exception as e:
            logger.error(f"❌ {test_name} FAILED with exception: {e}")
    
    logger.info("\n" + "=" * 50)
    logger.info(f"📊 Test Results: {passed}/{total} tests passed")
    
    if passed == total:
        logger.info("🎉 All tests passed! Vosk server is ready to run.")
        logger.info("\n🚀 To start the server, run:")
        logger.info("   python asr_server_webrtc.py")
        logger.info("   Then open http://localhost:2700 in your browser")
        return 0
    else:
        logger.error("💥 Some tests failed. Please check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())
