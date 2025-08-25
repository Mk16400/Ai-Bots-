const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

class AudioDebugger {
    constructor(logger) {
        this.logger = logger;
        this.audioDir = path.join(__dirname, '..', 'temp', 'audio');
        this.ensureAudioDirectory();
    }

    ensureAudioDirectory() {
        if (!fs.existsSync(this.audioDir)) {
            fs.mkdirSync(this.audioDir, { recursive: true });
            this.logger.info('Created audio directory:', this.audioDir);
        }
    }

    /**
     * Test TTS audio generation
     */
    async testTTSGeneration(text, voice = 'en-US-Standard-D') {
        this.logger.info('Testing TTS generation...', { text, voice });
        
        try {
            const ttsService = require('../services/ttsService');
            const audioBuffer = await ttsService.synthesizeSpeech(text, voice);
            
            const testFile = path.join(this.audioDir, `test_tts_${Date.now()}.wav`);
            fs.writeFileSync(testFile, audioBuffer);
            
            this.logger.info('TTS test successful', { 
                file: testFile, 
                size: audioBuffer.length 
            });
            
            return testFile;
        } catch (error) {
            this.logger.error('TTS test failed:', error);
            throw error;
        }
    }

    /**
     * Test audio file conversion
     */
    async testAudioConversion(inputFile, outputFormat = 'wav') {
        this.logger.info('Testing audio conversion...', { inputFile, outputFormat });
        
        try {
            const outputFile = path.join(
                this.audioDir, 
                `converted_${Date.now()}.${outputFormat}`
            );
            
            // Use FFmpeg for conversion
            const command = `ffmpeg -i "${inputFile}" -ar 8000 -ac 1 -acodec pcm_s16le "${outputFile}"`;
            await execAsync(command);
            
            const stats = fs.statSync(outputFile);
            this.logger.info('Audio conversion successful', { 
                output: outputFile, 
                size: stats.size 
            });
            
            return outputFile;
        } catch (error) {
            this.logger.error('Audio conversion failed:', error);
            throw error;
        }
    }

    /**
     * Test AMI connection
     */
    async testAMIConnection(amiConfig) {
        this.logger.info('Testing AMI connection...', { 
            host: amiConfig.host, 
            port: amiConfig.port 
        });
        
        const AsteriskManager = require('asterisk-manager');
        
        return new Promise((resolve, reject) => {
            const ami = new AsteriskManager(
                amiConfig.port,
                amiConfig.host,
                amiConfig.username,
                amiConfig.password,
                true
            );

            const timeout = setTimeout(() => {
                ami.disconnect();
                reject(new Error('AMI connection timeout'));
            }, 10000);

            ami.on('connect', () => {
                clearTimeout(timeout);
                this.logger.info('AMI connection successful');
                ami.disconnect();
                resolve(true);
            });

            ami.on('error', (error) => {
                clearTimeout(timeout);
                this.logger.error('AMI connection failed:', error);
                reject(error);
            });

            ami.connect();
        });
    }

    /**
     * Test audio playback command
     */
    async testAudioPlayback(audioFile, channel, amiConfig) {
        this.logger.info('Testing audio playback...', { audioFile, channel });
        
        const AsteriskManager = require('asterisk-manager');
        
        return new Promise((resolve, reject) => {
            const ami = new AsteriskManager(
                amiConfig.port,
                amiConfig.host,
                amiConfig.username,
                amiConfig.password,
                true
            );

            ami.on('connect', () => {
                this.logger.info('Connected to AMI for playback test');
                
                // Send playback command
                ami.action({
                    Action: 'Originate',
                    Channel: channel,
                    Application: 'Playback',
                    Data: audioFile.replace(/\.[^/.]+$/, ''), // Remove extension
                    CallerID: 'Bot Test <1000>'
                }, (error, response) => {
                    if (error) {
                        this.logger.error('Playback command failed:', error);
                        ami.disconnect();
                        reject(error);
                    } else {
                        this.logger.info('Playback command sent successfully:', response);
                        ami.disconnect();
                        resolve(response);
                    }
                });
            });

            ami.on('error', (error) => {
                this.logger.error('AMI playback test error:', error);
                reject(error);
            });

            ami.connect();
        });
    }

    /**
     * Analyze audio file properties
     */
    async analyzeAudioFile(filePath) {
        this.logger.info('Analyzing audio file...', { filePath });
        
        try {
            // Use FFprobe to get audio info
            const command = `ffprobe -v quiet -print_format json -show_format -show_streams "${filePath}"`;
            const { stdout } = await execAsync(command);
            const audioInfo = JSON.parse(stdout);
            
            const analysis = {
                format: audioInfo.format.format_name,
                duration: parseFloat(audioInfo.format.duration),
                size: parseInt(audioInfo.format.size),
                streams: audioInfo.streams.map(stream => ({
                    codec: stream.codec_name,
                    sample_rate: stream.sample_rate,
                    channels: stream.channels,
                    bit_rate: stream.bit_rate
                }))
            };
            
            this.logger.info('Audio analysis complete:', analysis);
            return analysis;
        } catch (error) {
            this.logger.error('Audio analysis failed:', error);
            throw error;
        }
    }

    /**
     * Run comprehensive audio system test
     */
    async runComprehensiveTest(testConfig = {}) {
        const results = {
            tts: false,
            conversion: false,
            ami: false,
            playback: false,
            errors: []
        };

        try {
            // Test 1: TTS Generation
            this.logger.info('=== Starting Comprehensive Audio Test ===');
            
            const testText = testConfig.testText || 'Hello, this is a test of the bot audio system.';
            const ttsFile = await this.testTTSGeneration(testText);
            results.tts = true;
            
            // Test 2: Audio Analysis
            const analysis = await this.analyzeAudioFile(ttsFile);
            this.logger.info('Generated audio analysis:', analysis);
            
            // Test 3: Audio Conversion
            if (testConfig.testConversion !== false) {
                const convertedFile = await this.testAudioConversion(ttsFile);
                results.conversion = true;
                
                // Analyze converted file
                const convertedAnalysis = await this.analyzeAudioFile(convertedFile);
                this.logger.info('Converted audio analysis:', convertedAnalysis);
            }
            
            // Test 4: AMI Connection
            if (testConfig.amiConfig) {
                await this.testAMIConnection(testConfig.amiConfig);
                results.ami = true;
                
                // Test 5: Audio Playback (if channel provided)
                if (testConfig.testChannel) {
                    await this.testAudioPlayback(ttsFile, testConfig.testChannel, testConfig.amiConfig);
                    results.playback = true;
                }
            }
            
        } catch (error) {
            results.errors.push(error.message);
            this.logger.error('Test failed:', error);
        }
        
        this.logger.info('=== Comprehensive Test Results ===', results);
        return results;
    }

    /**
     * Monitor audio directory for files
     */
    startAudioMonitoring() {
        this.logger.info('Starting audio directory monitoring...');
        
        fs.watch(this.audioDir, (eventType, filename) => {
            if (filename) {
                const filePath = path.join(this.audioDir, filename);
                this.logger.info('Audio file event:', { 
                    event: eventType, 
                    file: filename,
                    path: filePath
                });
                
                if (eventType === 'rename' && fs.existsSync(filePath)) {
                    // New file created
                    fs.stat(filePath, (err, stats) => {
                        if (!err) {
                            this.logger.info('New audio file details:', {
                                file: filename,
                                size: stats.size,
                                created: stats.birthtime
                            });
                        }
                    });
                }
            }
        });
    }

    /**
     * Clean up test files
     */
    cleanup() {
        try {
            const files = fs.readdirSync(this.audioDir);
            let cleaned = 0;
            
            files.forEach(file => {
                if (file.startsWith('test_') || file.startsWith('converted_')) {
                    const filePath = path.join(this.audioDir, file);
                    fs.unlinkSync(filePath);
                    cleaned++;
                }
            });
            
            this.logger.info(`Cleaned up ${cleaned} test audio files`);
        } catch (error) {
            this.logger.error('Cleanup failed:', error);
        }
    }
}

module.exports = AudioDebugger;
