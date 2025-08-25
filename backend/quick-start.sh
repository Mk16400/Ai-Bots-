#!/bin/bash

# Quick Start Script for Complete Seamless Integration
# This script helps you get the Unified Bot Service running quickly

echo "🚀 Quick Start for Complete Seamless Integration"
echo "================================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
check_nodejs() {
    print_status "Checking Node.js installation..."
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_success "Node.js found: $NODE_VERSION"
    else
        print_error "Node.js not found. Please install Node.js 16 or higher."
        echo "Visit: https://nodejs.org/"
        exit 1
    fi
}

# Check if npm is installed
check_npm() {
    print_status "Checking npm installation..."
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        print_success "npm found: $NPM_VERSION"
    else
        print_error "npm not found. Please install npm."
        exit 1
    fi
}

# Install dependencies
install_dependencies() {
    print_status "Installing Node.js dependencies..."
    if npm install; then
        print_success "Dependencies installed successfully"
    else
        print_error "Failed to install dependencies"
        exit 1
    fi
}

# Check environment file
check_env() {
    print_status "Checking environment configuration..."
    if [ -f ".env" ]; then
        print_success ".env file found"
    else
        print_warning ".env file not found"
        if [ -f ".env.example" ]; then
            print_status "Copying .env.example to .env"
            cp .env.example .env
            print_warning "Please edit .env file with your configuration"
        else
            print_error "No .env.example file found. Please create .env file manually."
        fi
    fi
}

# Check Firebase credentials
check_firebase() {
    print_status "Checking Firebase configuration..."
    if [ -f "config/service-account-key.json" ] || [ -f "config/voicebotai-39243-8dc1643e3e21.json" ]; then
        print_success "Firebase credentials found"
    else
        print_warning "Firebase credentials not found"
        print_status "Please ensure you have one of these files:"
        echo "  - config/service-account-key.json"
        echo "  - config/voicebotai-39243-8dc1643e3e21.json"
    fi
}

# Check Vosk server
check_vosk() {
    print_status "Checking Vosk STT server..."
    if command -v python3 &> /dev/null; then
        print_success "Python3 found - Vosk server can be started"
        
        # Check if Vosk models exist
        if [ -d "models" ] || [ -d "vosk-model-small-en-us-0.15" ]; then
            print_success "Vosk models found"
        else
            print_warning "Vosk models not found"
            print_status "To download Vosk models, run:"
            echo "  mkdir models"
            echo "  cd models"
            echo "  wget https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"
            echo "  unzip vosk-model-small-en-us-0.15.zip"
        fi
    else
        print_warning "Python3 not found - Vosk server cannot be started"
    fi
}

# Start Vosk server
start_vosk() {
    print_status "Starting Vosk STT server..."
    if [ -f "start-vosk-server.py" ]; then
        print_status "Starting Vosk server in background..."
        python3 start-vosk-server.py &
        VOSK_PID=$!
        echo $VOSK_PID > .vosk.pid
        sleep 3
        
        if kill -0 $VOSK_PID 2>/dev/null; then
            print_success "Vosk server started (PID: $VOSK_PID)"
        else
            print_error "Failed to start Vosk server"
        fi
    else
        print_warning "start-vosk-server.py not found"
    fi
}

# Start the main server
start_server() {
    print_status "Starting the main server..."
    if [ -f "server.js" ]; then
        print_status "Starting server in background..."
        node server.js &
        SERVER_PID=$!
        echo $SERVER_PID > .server.pid
        sleep 3
        
        if kill -0 $SERVER_PID 2>/dev/null; then
            print_success "Server started (PID: $SERVER_PID)"
        else
            print_error "Failed to start server"
        fi
    else
        print_error "server.js not found"
        exit 1
    fi
}

# Run tests
run_tests() {
    print_status "Running integration tests..."
    if [ -f "test-complete-integration.js" ]; then
        print_status "Starting test suite..."
        node test-complete-integration.js
    else
        print_warning "test-complete-integration.js not found"
    fi
}

# Show status
show_status() {
    echo ""
    echo "📊 System Status"
    echo "================"
    
    # Check server status
    if [ -f ".server.pid" ]; then
        SERVER_PID=$(cat .server.pid)
        if kill -0 $SERVER_PID 2>/dev/null; then
            print_success "Main server: Running (PID: $SERVER_PID)"
        else
            print_error "Main server: Not running"
        fi
    else
        print_error "Main server: PID file not found"
    fi
    
    # Check Vosk status
    if [ -f ".vosk.pid" ]; then
        VOSK_PID=$(cat .vosk.pid)
        if kill -0 $VOSK_PID 2>/dev/null; then
            print_success "Vosk server: Running (PID: $VOSK_PID)"
        else
            print_error "Vosk server: Not running"
        fi
    else
        print_error "Vosk server: PID file not found"
    fi
    
    # Check ports
    if netstat -an 2>/dev/null | grep -q ":5000.*LISTEN"; then
        print_success "Port 5000: Active (Main server)"
    else
        print_error "Port 5000: Not active"
    fi
    
    if netstat -an 2>/dev/null | grep -q ":2700.*LISTEN"; then
        print_success "Port 2700: Active (Vosk STT)"
    else
        print_error "Port 2700: Not active"
    fi
}

# Stop services
stop_services() {
    print_status "Stopping all services..."
    
    if [ -f ".server.pid" ]; then
        SERVER_PID=$(cat .server.pid)
        if kill -0 $SERVER_PID 2>/dev/null; then
            kill $SERVER_PID
            print_success "Main server stopped"
        fi
        rm -f .server.pid
    fi
    
    if [ -f ".vosk.pid" ]; then
        VOSK_PID=$(cat .vosk.pid)
        if kill -0 $VOSK_PID 2>/dev/null; then
            kill $VOSK_PID
            print_success "Vosk server stopped"
        fi
        rm -f .vosk.pid
    fi
}

# Show help
show_help() {
    echo ""
    echo "Usage: $0 [OPTION]"
    echo ""
    echo "Options:"
    echo "  start     Start all services (default)"
    echo "  stop      Stop all services"
    echo "  status    Show system status"
    echo "  test      Run integration tests"
    echo "  help      Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0              # Start all services"
    echo "  $0 start        # Start all services"
    echo "  $0 stop         # Stop all services"
    echo "  $0 status       # Show status"
    echo "  $0 test         # Run tests"
}

# Main execution
main() {
    case "${1:-start}" in
        "start")
            echo "🚀 Starting Complete Seamless Integration..."
            check_nodejs
            check_npm
            install_dependencies
            check_env
            check_firebase
            check_vosk
            start_vosk
            start_server
            show_status
            print_success "Setup complete! Your bot integration is ready."
            echo ""
            echo "🌐 API available at: http://localhost:5000"
            echo "📚 Documentation: COMPLETE_INTEGRATION_GUIDE.md"
            echo "🧪 Run tests: $0 test"
            echo "📊 Check status: $0 status"
            echo "🛑 Stop services: $0 stop"
            ;;
        "stop")
            stop_services
            print_success "All services stopped"
            ;;
        "status")
            show_status
            ;;
        "test")
            run_tests
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
}

# Trap to cleanup on exit
trap 'echo ""; print_status "Cleaning up..."; stop_services' EXIT

# Run main function
main "$@"
