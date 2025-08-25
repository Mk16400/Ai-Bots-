# 🤖 Allegiant IT Solutions Voicebot Backend Documentation

## Overview
This documentation provides a comprehensive analysis of the voicebot backend system that creates a bridge between VICIdial dialer system and AI-powered conversational bots with speech recognition and text-to-speech capabilities.

## 🏗️ System Architecture

The voicebot backend consists of several integrated components:

1. **VICIdial Integration Layer** - Connects to VICIdial dialer system
2. **Speech Recognition Engine** - VOSK-based real-time speech processing  
3. **Text-to-Speech Service** - Google Cloud TTS for bot responses
4. **Web Automation Controller** - Playwright-based VICIdial web interface automation
5. **Session Management System** - Firebase-based conversation state tracking
6. **Bot Logic Engine** - Script execution and response classification

## 📁 Documentation Structure

- `system-architecture.md` - Detailed system architecture and component interactions
- `api-endpoints.md` - Complete API documentation for all endpoints
- `bot-session-flow.md` - Step-by-step bot session initialization and management
- `vicidial-integration.md` - VICIdial connection methods and API usage  
- `speech-processing.md` - Speech recognition and TTS implementation details
- `code-analysis/` - Directory containing detailed code analysis for each component
- `configuration.md` - Environment variables and configuration details
- `deployment.md` - Deployment instructions and requirements

## 🚀 Quick Start

1. **Prerequisites**: Node.js, VICIdial system, Google Cloud TTS API
2. **Environment Setup**: Configure `.env` file with VICIdial and Google credentials
3. **Agent Login**: Use `/web-login-agent` endpoint to establish VICIdial sessions
4. **Bot Assignment**: Assign bots to campaigns via `/assign-bot-with-auto-login`  
5. **Session Management**: Start conversations with `/start-bot-session`

## 🔧 Key Features

- **Real-time Speech Recognition** using VOSK offline models
- **Dynamic Bot Script Execution** with Firebase storage
- **Automated Agent Management** with session tracking
- **VICIdial Web Automation** for seamless integration
- **Call Control Functions** (transfer, hangup, status management)
- **Multi-Agent Support** with 8001-8030 agent range

## 📊 System Flow

```
Incoming Call → VICIdial → Agent Login → Bot Assignment → 
Speech Recognition → Response Classification → 
Action Decision (Continue/Transfer/Hangup) → TTS Response
```

## 🔍 Analysis Date
Generated: August 11, 2025

## 📧 Contact
System analyzed for Allegiant IT Solutions voicebot backend implementation.
