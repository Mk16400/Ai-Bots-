/**
 * Enhanced Bot Logger
 * 
 * Provides focused logging for bot-related activities while filtering out
 * noise from AMI and other verbose services.
 */

const winston = require('winston');
const path = require('path');

class BotLogger {
  constructor() {
    this.createLogger();
    this.startupLogs = [];
    this.botEventCount = 0;
    this.callEventCount = 0;
  }

  createLogger() {
    // Create custom format for bot events
    const botFormat = winston.format.combine(
      winston.format.timestamp({ format: 'HH:mm:ss' }),
      winston.format.colorize({ all: true }),
      winston.format.printf(({ level, message, timestamp, ...meta }) => {
        let logMessage = `${timestamp} ${level}: ${message}`;
        
        // Add metadata for important events
        if (meta.agentId || meta.botId || meta.callId || meta.channel) {
          const details = [];
          if (meta.agentId) details.push(`Agent:${meta.agentId}`);
          if (meta.botId) details.push(`Bot:${meta.botId}`);
          if (meta.callId) details.push(`Call:${meta.callId}`);
          if (meta.channel) details.push(`Ch:${meta.channel.split('-')[0]}`);
          
          if (details.length > 0) {
            logMessage += ` [${details.join(' | ')}]`;
          }
        }
        
        return logMessage;
      })
    );

    // Create the logger
    this.logger = winston.createLogger({
      level: 'info',
      format: botFormat,
      transports: [
        new winston.transports.Console({
          format: botFormat
        }),
        new winston.transports.File({
          filename: path.join(__dirname, '../logs/bot-activity.log'),
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
          maxsize: 10 * 1024 * 1024, // 10MB
          maxFiles: 3
        })
      ]
    });

    // Ensure logs directory exists
    const logDir = path.join(__dirname, '../logs');
    if (!require('fs').existsSync(logDir)) {
      require('fs').mkdirSync(logDir, { recursive: true });
    }
  }

  // System Events
  system(message, meta = {}) {
    this.logger.info(`🔧 ${message}`, meta);
  }

  startup(message, meta = {}) {
    this.startupLogs.push({ message, meta, timestamp: new Date() });
    this.logger.info(`🚀 ${message}`, meta);
  }

  // Bot Assignment Events
  assignment(message, meta = {}) {
    this.logger.info(`📋 ${message}`, meta);
  }

  // Call Events
  call(message, meta = {}) {
    this.callEventCount++;
    this.logger.info(`📞 ${message}`, meta);
  }

  // Bot Speaking Events
  botSpeaking(message, meta = {}) {
    this.botEventCount++;
    this.logger.info(`🗣️ BOT: ${message}`, meta);
  }

  // Bot Listening Events
  botListening(message, meta = {}) {
    this.logger.info(`👂 BOT: ${message}`, meta);
  }

  // TTS Events
  tts(message, meta = {}) {
    this.logger.info(`🔊 TTS: ${message}`, meta);
  }

  // STT Events
  stt(message, meta = {}) {
    this.logger.info(`🎤 STT: ${message}`, meta);
  }

  // Agent Events
  agent(message, meta = {}) {
    this.logger.info(`👤 AGENT: ${message}`, meta);
  }

  // Error Events
  error(message, error = null, meta = {}) {
    if (error) {
      meta.error = error.message;
      meta.stack = error.stack;
    }
    this.logger.error(`❌ ERROR: ${message}`, meta);
  }

  // Warning Events
  warning(message, meta = {}) {
    this.logger.warn(`⚠️ WARNING: ${message}`, meta);
  }

  // Success Events
  success(message, meta = {}) {
    this.logger.info(`✅ SUCCESS: ${message}`, meta);
  }

  // Debug Events (only shown in development)
  debug(message, meta = {}) {
    if (process.env.NODE_ENV === 'development' || process.env.DEBUG) {
      this.logger.debug(`🐛 DEBUG: ${message}`, meta);
    }
  }

  // AMI Events (filtered to only important ones)
  ami(eventType, message, meta = {}) {
    // Only log important AMI events
    const importantEvents = ['Dial', 'Bridge', 'Hangup', 'NewChannel', 'AgentConnect', 'AgentComplete'];
    
    if (importantEvents.includes(eventType)) {
      this.logger.info(`📡 AMI-${eventType}: ${message}`, meta);
    }
  }

  // Stats and Summary
  getStats() {
    return {
      botEvents: this.botEventCount,
      callEvents: this.callEventCount,
      uptime: process.uptime(),
      startupLogs: this.startupLogs.length
    };
  }

  // Print startup summary
  printStartupSummary() {
    console.log('\n📊 BOT SYSTEM STARTUP SUMMARY');
    console.log('═══════════════════════════════');
    
    this.startupLogs.forEach((log, index) => {
      console.log(`${index + 1}. ✅ ${log.message}`);
    });
    
    const stats = this.getStats();
    console.log(`\n🎯 System Ready! Events: ${stats.botEvents} bot, ${stats.callEvents} call`);
    console.log('═══════════════════════════════\n');
  }

  // Print periodic summary
  printActivitySummary() {
    const stats = this.getStats();
    console.log('\n📈 ACTIVITY SUMMARY');
    console.log(`🤖 Bot Events: ${stats.botEvents}`);
    console.log(`📞 Call Events: ${stats.callEvents}`);
    console.log(`⏰ Uptime: ${Math.floor(stats.uptime / 60)}m ${Math.floor(stats.uptime % 60)}s\n`);
  }
}

// Create singleton instance
const botLogger = new BotLogger();

module.exports = botLogger;
