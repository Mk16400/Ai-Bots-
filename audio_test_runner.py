# Import the AudioDebugger
from audio_debugger import AudioDebugger

# Configure your settings here
CONFIG = {
    'asterisk_manager': {
        'host': 'your_ami_host',
        'port': 5038,
        'username': 'your_ami_user',
        'secret': 'your_ami_secret',
    },
    'sip_channel': 'your_sip_channel', # Example: SIP/1000
    'test_file_dir': 'D:/alphonic-bots/test-audio-files',
}

# Function to run comprehensive audio tests
def run_audio_system_test():
    debugger = AudioDebugger(
        ami_host=CONFIG['asterisk_manager']['host'],
        ami_port=CONFIG['asterisk_manager']['port'],
        ami_user=CONFIG['asterisk_manager']['username'],
        ami_secret=CONFIG['asterisk_manager']['secret'],
        sip_channel=CONFIG['sip_channel'],
        test_file_dir=CONFIG['test_file_dir']
    )

    # Run a full audio pipeline test
    debugger.run_comprehensive_test()

if __name__ == '__main__':
    run_audio_system_test()
