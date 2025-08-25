// Audio Bridge Configuration for Vicidial Integration
// This file contains configuration for connecting bot speech to Vicidial phone calls

module.exports = {
  // Asterisk Manager Interface (AMI) Configuration
  asterisk: {
    host: process.env.ASTERISK_HOST || 'localhost',
    port: process.env.ASTERISK_PORT || 5038,
    username: process.env.ASTERISK_USER || 'admin',
    password: process.env.ASTERISK_PASS || '1234',
    
    // Audio playback settings
    audioFormat: 'wav',
    sampleRate: 8000,
    channels: 1,
    
    // Channel naming patterns (adjust for your Vicidial setup)
    channelPatterns: {
      agent: 'SIP/{agentId}-*',
      inbound: 'SIP/trunk-in-*',
      outbound: 'SIP/trunk-out-*'
    }
  },
  
  // Vicidial Audio Directory Configuration
  vicidial: {
    audioDirectory: process.env.VICIDIAL_AUDIO_DIR || '/var/lib/asterisk/sounds/',
    tempDirectory: process.env.VICIDIAL_TEMP_DIR || '/tmp/alphonic_bot_audio/',
    
    // Vicidial API endpoints for audio playback
    apiEndpoints: {
      playAudio: '/agc/api.php',
      uploadAudio: '/agc/upload_audio.php'
    },
    
    // Audio file naming convention
    audioFilePrefix: 'bot_audio_',
    maxAudioFiles: 1000, // Maximum number of audio files to keep
    cleanupInterval: 3600000 // 1 hour in milliseconds
  },
  
  // Audio Processing Configuration
  audioProcessing: {
    // FFmpeg path (auto-detected if not specified)
    ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
    
    // Telephony audio format settings
    telephony: {
      codec: 'pcm_mulaw', // μ-law for telephony
      sampleRate: 8000,
      channels: 1,
      bitRate: '64k'
    },
    
    // WAV format settings
    wav: {
      codec: 'pcm_s16le',
      sampleRate: 8000,
      channels: 1
    },
    
    // Conversion timeouts
    conversionTimeout: 30000, // 30 seconds
    maxFileSize: 10 * 1024 * 1024 // 10MB
  },
  
  // Logging configuration
  logging: {
    audioPlayback: true,
    audioConversion: true,
    channelDetection: true,
    cleanup: false
  },
  
  // Feature flags
  features: {
    enableAsteriskAMI: process.env.ENABLE_ASTERISK_AMI === 'true',
    enableVicidialAPI: process.env.ENABLE_VICIDIAL_API !== 'false', // Default enabled
    enableDirectStreaming: process.env.ENABLE_DIRECT_STREAMING === 'true',
    enableAudioCache: process.env.ENABLE_AUDIO_CACHE !== 'false', // Default enabled
    enableFFmpegConversion: process.env.ENABLE_FFMPEG === 'true'
  },
  
  // Retry and timeout settings
  retries: {
    maxRetries: 3,
    retryDelay: 1000, // 1 second
    playbackTimeout: 10000, // 10 seconds
    channelDetectionTimeout: 5000 // 5 seconds
  }
};
