<template>
  <div class="live-monitoring-dashboard">
    <!-- Header -->
    <div class="dashboard-header">
      <h1 class="title">
        <i class="material-icons">headset_mic</i>
        Live Bot Monitoring Dashboard
      </h1>
      <div class="stats-bar">
        <div class="stat-card">
          <span class="stat-label">Active Sessions</span>
          <span class="stat-value">{{ statistics.activeSessions || 0 }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Total Sessions</span>
          <span class="stat-value">{{ statistics.totalSessions || 0 }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Transferred</span>
          <span class="stat-value">{{ statistics.transferredSessions || 0 }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Avg Interactions</span>
          <span class="stat-value">{{ Math.round(statistics.averageInteractions || 0) }}</span>
        </div>
        <div class="connection-status" :class="{ 'connected': isConnected, 'disconnected': !isConnected }">
          <i class="material-icons">{{ isConnected ? 'wifi' : 'wifi_off' }}</i>
          {{ isConnected ? 'Connected' : 'Disconnected' }}
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <div class="dashboard-content">
      <!-- Sessions List -->
      <div class="sessions-panel">
        <div class="panel-header">
          <h2>Active Sessions</h2>
          <button class="btn-primary" @click="createTestSession">
            <i class="material-icons">add</i>
            Test Session
          </button>
        </div>
        
        <div class="sessions-list">
          <div 
            v-for="session in activeSessions" 
            :key="session.id"
            class="session-card"
            :class="{ 'selected': selectedSession?.id === session.id }"
            @click="selectSession(session)"
          >
            <div class="session-header">
              <div class="session-info">
                <h3>{{ session.customerInfo?.name || 'Unknown Customer' }}</h3>
                <p class="session-phone">{{ session.customerInfo?.phone || 'No phone' }}</p>
              </div>
              <div class="session-status" :class="session.status">
                {{ session.status }}
              </div>
            </div>
            <div class="session-meta">
              <span class="meta-item">
                <i class="material-icons">chat</i>
                {{ session.messageCount }} messages
              </span>
              <span class="meta-item">
                <i class="material-icons">schedule</i>
                {{ formatTime(session.startTime) }}
              </span>
              <span class="meta-item">
                <i class="material-icons">psychology</i>
                {{ session.currentIntent || 'greeting' }}
              </span>
            </div>
            <div class="session-actions">
              <button 
                v-if="session.status === 'connected'" 
                class="btn-transfer"
                @click.stop="transferSession(session.id)"
              >
                Transfer
              </button>
              <button 
                class="btn-danger"
                @click.stop="terminateSession(session.id)"
              >
                End
              </button>
            </div>
          </div>
          
          <div v-if="activeSessions.length === 0" class="no-sessions">
            <i class="material-icons">speaker_phone</i>
            <p>No active sessions</p>
            <p class="subtitle">Create a test session or wait for customer calls</p>
          </div>
        </div>
      </div>

      <!-- Conversation Panel -->
      <div class="conversation-panel">
        <div class="panel-header">
          <h2>Live Conversation</h2>
          <div v-if="selectedSession" class="conversation-controls">
            <button class="btn-secondary" @click="refreshConversation">
              <i class="material-icons">refresh</i>
            </button>
            <button class="btn-primary" @click="showManualResponseModal = true">
              <i class="material-icons">record_voice_over</i>
              Manual Response
            </button>
          </div>
        </div>
        
        <div class="conversation-content" ref="conversationContent">
          <div v-if="!selectedSession" class="no-selection">
            <i class="material-icons">chat_bubble_outline</i>
            <p>Select a session to view the conversation</p>
          </div>
          
          <div v-else class="messages">
            <div 
              v-for="message in conversation" 
              :key="`${message.timestamp}-${message.speaker}`"
              class="message"
              :class="{ 'bot': message.speaker === 'bot', 'customer': message.speaker === 'customer' }"
            >
              <div class="message-header">
                <span class="speaker">
                  <i class="material-icons">
                    {{ message.speaker === 'bot' ? 'smart_toy' : 'person' }}
                  </i>
                  {{ message.speaker === 'bot' ? 'Bot' : 'Customer' }}
                </span>
                <span class="timestamp">{{ formatMessageTime(message.timestamp) }}</span>
                <span v-if="message.intent" class="intent-tag">{{ message.intent }}</span>
              </div>
              <div class="message-content">
                {{ message.message }}
              </div>
              <div v-if="message.type === 'speech'" class="message-meta">
                <i class="material-icons">volume_up</i>
                Speech
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Manual Response Modal -->
    <div v-if="showManualResponseModal" class="modal-overlay" @click="showManualResponseModal = false">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Send Manual Bot Response</h3>
          <button class="btn-close" @click="showManualResponseModal = false">
            <i class="material-icons">close</i>
          </button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label for="manualMessage">Message</label>
            <textarea 
              id="manualMessage"
              v-model="manualMessage"
              placeholder="Type the message you want the bot to say..."
              rows="4"
            ></textarea>
          </div>
          <div class="form-group">
            <label for="messageIntent">Intent (optional)</label>
            <select id="messageIntent" v-model="manualIntent">
              <option value="manual">Manual</option>
              <option value="greeting">Greeting</option>
              <option value="product_info">Product Info</option>
              <option value="pricing">Pricing</option>
              <option value="objection_handling">Objection Handling</option>
              <option value="goodbye">Goodbye</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="showManualResponseModal = false">
            Cancel
          </button>
          <button 
            class="btn-primary" 
            @click="sendManualResponse"
            :disabled="!manualMessage.trim()"
          >
            <i class="material-icons">send</i>
            Send Response
          </button>
        </div>
      </div>
    </div>

    <!-- Audio Player (hidden) -->
    <audio ref="audioPlayer" preload="auto"></audio>
  </div>
</template>

<script>
export default {
  name: 'LiveMonitoringDashboard',
  data() {
    return {
      websocket: null,
      isConnected: false,
      activeSessions: [],
      selectedSession: null,
      conversation: [],
      statistics: {},
      showManualResponseModal: false,
      manualMessage: '',
      manualIntent: 'manual',
      reconnectAttempts: 0,
      maxReconnectAttempts: 5
    }
  },
  async mounted() {
    this.connectWebSocket();
    this.loadInitialData();
    
    // Auto-refresh statistics every 30 seconds
    this.statsInterval = setInterval(() => {
      this.loadStatistics();
    }, 30000);
  },
  beforeDestroy() {
    if (this.websocket) {
      this.websocket.close();
    }
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
    }
  },
  methods: {
    connectWebSocket() {
      const wsUrl = `ws://localhost:${process.env.VUE_APP_COMMUNICATION_WS_PORT || 8765}?type=frontend`;
      
      try {
        this.websocket = new WebSocket(wsUrl);
        
        this.websocket.onopen = () => {
          console.log('Connected to monitoring WebSocket');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          
          // Request current sessions
          this.websocket.send(JSON.stringify({ type: 'get_sessions' }));
        };
        
        this.websocket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.handleWebSocketMessage(data);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };
        
        this.websocket.onclose = () => {
          console.log('WebSocket connection closed');
          this.isConnected = false;
          this.attemptReconnect();
        };
        
        this.websocket.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnected = false;
        };
      } catch (error) {
        console.error('Failed to connect WebSocket:', error);
        this.attemptReconnect();
      }
    },
    
    attemptReconnect() {
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        
        setTimeout(() => {
          this.connectWebSocket();
        }, 2000 * this.reconnectAttempts); // Exponential backoff
      }
    },
    
    handleWebSocketMessage(data) {
      switch (data.type) {
        case 'sessions_update':
        case 'sessions_list':
          this.activeSessions = data.sessions || [];
          break;
          
        case 'new_session':
          if (data.session && !this.activeSessions.find(s => s.id === data.session.id)) {
            this.activeSessions.unshift(data.session);
          }
          break;
          
        case 'session_ended':
        case 'session_terminated':
          this.activeSessions = this.activeSessions.filter(s => s.id !== data.sessionId);
          if (this.selectedSession?.id === data.sessionId) {
            this.selectedSession = null;
            this.conversation = [];
          }
          break;
          
        case 'conversation_update':
          if (this.selectedSession?.id === data.sessionId) {
            this.conversation.push(data.message);
            this.$nextTick(() => {
              this.scrollToBottom();
            });
            
            // Play notification sound for new messages
            if (data.message.speaker === 'customer') {
              this.playNotificationSound();
            }
          }
          break;
          
        case 'conversation_data':
          if (this.selectedSession?.id === data.sessionId) {
            this.conversation = data.conversation || [];
            this.$nextTick(() => {
              this.scrollToBottom();
            });
          }
          break;
          
        case 'session_update':
          const sessionIndex = this.activeSessions.findIndex(s => s.id === data.sessionId);
          if (sessionIndex !== -1) {
            this.$set(this.activeSessions, sessionIndex, data.session);
            if (this.selectedSession?.id === data.sessionId) {
              this.selectedSession = data.session;
            }
          }
          break;
      }
    },
    
    async loadInitialData() {
      await this.loadSessions();
      await this.loadStatistics();
    },
    
    async loadSessions() {
      try {
        const response = await fetch('/api/customer-comm/sessions');
        const data = await response.json();
        
        if (data.success) {
          this.activeSessions = data.sessions;
        }
      } catch (error) {
        console.error('Failed to load sessions:', error);
      }
    },
    
    async loadStatistics() {
      try {
        const response = await fetch('/api/customer-comm/statistics');
        const data = await response.json();
        
        if (data.success) {
          this.statistics = data.statistics;
        }
      } catch (error) {
        console.error('Failed to load statistics:', error);
      }
    },
    
    selectSession(session) {
      this.selectedSession = session;
      this.loadConversation(session.id);
    },
    
    async loadConversation(sessionId) {
      if (this.websocket && this.isConnected) {
        this.websocket.send(JSON.stringify({
          type: 'get_conversation',
          sessionId: sessionId
        }));
      } else {
        // Fallback to API
        try {
          const response = await fetch(`/api/customer-comm/sessions/${sessionId}`);
          const data = await response.json();
          
          if (data.success) {
            this.conversation = data.session.conversation || [];
            this.$nextTick(() => {
              this.scrollToBottom();
            });
          }
        } catch (error) {
          console.error('Failed to load conversation:', error);
        }
      }
    },
    
    async refreshConversation() {
      if (this.selectedSession) {
        await this.loadConversation(this.selectedSession.id);
      }
    },
    
    async sendManualResponse() {
      if (!this.selectedSession || !this.manualMessage.trim()) {
        return;
      }
      
      try {
        const response = await fetch(`/api/customer-comm/sessions/${this.selectedSession.id}/message`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: this.manualMessage.trim(),
            intent: this.manualIntent
          })
        });
        
        const data = await response.json();
        
        if (data.success) {
          this.showManualResponseModal = false;
          this.manualMessage = '';
          this.manualIntent = 'manual';
        } else {
          alert('Failed to send message: ' + data.error);
        }
      } catch (error) {
        console.error('Failed to send manual response:', error);
        alert('Failed to send message');
      }
    },
    
    async transferSession(sessionId) {
      if (!confirm('Are you sure you want to transfer this session to a human agent?')) {
        return;
      }
      
      try {
        const response = await fetch(`/api/customer-comm/sessions/${sessionId}/transfer`, {
          method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
          console.log('Session transferred successfully');
        } else {
          alert('Failed to transfer session: ' + data.error);
        }
      } catch (error) {
        console.error('Failed to transfer session:', error);
        alert('Failed to transfer session');
      }
    },
    
    async terminateSession(sessionId) {
      if (!confirm('Are you sure you want to terminate this session?')) {
        return;
      }
      
      try {
        const response = await fetch(`/api/customer-comm/sessions/${sessionId}`, {
          method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
          console.log('Session terminated successfully');
        } else {
          alert('Failed to terminate session: ' + data.error);
        }
      } catch (error) {
        console.error('Failed to terminate session:', error);
        alert('Failed to terminate session');
      }
    },
    
    async createTestSession() {
      try {
        const response = await fetch('/api/customer-comm/simulate-customer', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: `Test Customer ${Date.now()}`,
            phone: '+1234567890',
            message: 'Hello, I\'m interested in your services'
          })
        });
        
        const data = await response.json();
        
        if (data.success) {
          console.log('Test session created:', data.sessionId);
        } else {
          alert('Failed to create test session: ' + data.error);
        }
      } catch (error) {
        console.error('Failed to create test session:', error);
        alert('Failed to create test session');
      }
    },
    
    formatTime(timestamp) {
      return new Date(timestamp).toLocaleTimeString();
    },
    
    formatMessageTime(timestamp) {
      const date = new Date(timestamp);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    },
    
    scrollToBottom() {
      if (this.$refs.conversationContent) {
        const element = this.$refs.conversationContent;
        element.scrollTop = element.scrollHeight;
      }
    },
    
    playNotificationSound() {
      // Create a simple notification beep
      if (this.$refs.audioPlayer) {
        // You can replace this with an actual audio file
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);
      }
    }
  }
}
</script>

<style scoped>
.live-monitoring-dashboard {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f5f5f5;
  font-family: 'Roboto', sans-serif;
}

.dashboard-header {
  background: #1976d2;
  color: white;
  padding: 1rem 2rem;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.title {
  margin: 0 0 1rem 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.5rem;
  font-weight: 300;
}

.stats-bar {
  display: flex;
  gap: 2rem;
  align-items: center;
}

.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-label {
  font-size: 0.8rem;
  opacity: 0.8;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 500;
}

.connection-status {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 20px;
  font-size: 0.9rem;
}

.connection-status.connected {
  background: rgba(76, 175, 80, 0.2);
  color: #4caf50;
}

.connection-status.disconnected {
  background: rgba(244, 67, 54, 0.2);
  color: #f44336;
}

.dashboard-content {
  flex: 1;
  display: grid;
  grid-template-columns: 400px 1fr;
  gap: 1rem;
  padding: 1rem;
  overflow: hidden;
}

.sessions-panel, .conversation-panel {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-header {
  padding: 1rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-header h2 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 500;
}

.sessions-list {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.session-card {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
  cursor: pointer;
  transition: all 0.2s;
}

.session-card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}

.session-card.selected {
  border-color: #1976d2;
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.2);
}

.session-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.5rem;
}

.session-info h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 500;
}

.session-phone {
  margin: 0;
  font-size: 0.8rem;
  color: #666;
}

.session-status {
  padding: 0.25rem 0.5rem;
  border-radius: 12px;
  font-size: 0.7rem;
  font-weight: 500;
  text-transform: uppercase;
}

.session-status.connected {
  background: #e8f5e8;
  color: #2e7d2e;
}

.session-status.transferred {
  background: #fff3e0;
  color: #ef6c00;
}

.session-status.disconnected {
  background: #ffebee;
  color: #c62828;
}

.session-meta {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.5rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8rem;
  color: #666;
}

.meta-item .material-icons {
  font-size: 16px;
}

.session-actions {
  display: flex;
  gap: 0.5rem;
}

.no-sessions {
  text-align: center;
  padding: 2rem;
  color: #666;
}

.no-sessions .material-icons {
  font-size: 48px;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.conversation-content {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.no-selection {
  text-align: center;
  padding: 2rem;
  color: #666;
}

.no-selection .material-icons {
  font-size: 48px;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.message {
  max-width: 80%;
  padding: 1rem;
  border-radius: 12px;
  position: relative;
}

.message.bot {
  align-self: flex-start;
  background: #e3f2fd;
  border-bottom-left-radius: 4px;
}

.message.customer {
  align-self: flex-end;
  background: #f3e5f5;
  border-bottom-right-radius: 4px;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: 0.8rem;
}

.speaker {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-weight: 500;
}

.speaker .material-icons {
  font-size: 16px;
}

.timestamp {
  color: #666;
}

.intent-tag {
  background: rgba(25, 118, 210, 0.1);
  color: #1976d2;
  padding: 0.125rem 0.5rem;
  border-radius: 8px;
  font-size: 0.7rem;
}

.message-content {
  font-size: 0.9rem;
  line-height: 1.4;
}

.message-meta {
  margin-top: 0.5rem;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.7rem;
  color: #666;
}

.message-meta .material-icons {
  font-size: 14px;
}

.conversation-controls {
  display: flex;
  gap: 0.5rem;
}

/* Buttons */
.btn-primary, .btn-secondary, .btn-transfer, .btn-danger, .btn-close {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8rem;
  transition: all 0.2s;
}

.btn-primary {
  background: #1976d2;
  color: white;
}

.btn-primary:hover {
  background: #1565c0;
}

.btn-secondary {
  background: #e0e0e0;
  color: #333;
}

.btn-secondary:hover {
  background: #d0d0d0;
}

.btn-transfer {
  background: #ff9800;
  color: white;
  font-size: 0.7rem;
  padding: 0.25rem 0.5rem;
}

.btn-transfer:hover {
  background: #f57c00;
}

.btn-danger {
  background: #f44336;
  color: white;
  font-size: 0.7rem;
  padding: 0.25rem 0.5rem;
}

.btn-danger:hover {
  background: #d32f2f;
}

.btn-close {
  background: none;
  color: #666;
  padding: 0.25rem;
}

.btn-close:hover {
  background: #f0f0f0;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 8px;
  max-width: 500px;
  width: 90%;
  max-height: 80vh;
  overflow: auto;
}

.modal-header {
  padding: 1rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-header h3 {
  margin: 0;
}

.modal-body {
  padding: 1rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
}

.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-family: inherit;
}

.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: #1976d2;
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.2);
}

.modal-footer {
  padding: 1rem;
  border-top: 1px solid #e0e0e0;
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

/* Responsive */
@media (max-width: 768px) {
  .dashboard-content {
    grid-template-columns: 1fr;
    grid-template-rows: 300px 1fr;
  }
  
  .stats-bar {
    flex-wrap: wrap;
    gap: 1rem;
  }
}
</style>
