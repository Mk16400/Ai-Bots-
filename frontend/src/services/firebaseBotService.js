import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp,
  onSnapshot 
} from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Enhanced Firebase Bot Service for managing bot speaking sessions
 */
class FirebaseBotService {
  constructor() {
    this.botsCollection = 'bots';
    this.sessionsCollection = 'bot_sessions';
    this.analyticsCollection = 'bot_analytics';
  }

  /**
   * Get all bots with enhanced metadata
   */
  async getAllBots() {
    try {
      const querySnapshot = await getDocs(
        query(collection(db, this.botsCollection), orderBy('createdAt', 'desc'))
      );
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate?.() || new Date(doc.data().createdAt),
        updatedAt: doc.data().updatedAt?.toDate?.() || new Date(doc.data().updatedAt || doc.data().createdAt)
      }));
    } catch (error) {
      console.error('Error fetching bots from Firebase:', error);
      throw error;
    }
  }

  /**
   * Get a specific bot by ID
   */
  async getBotById(botId) {
    try {
      const docRef = doc(db, this.botsCollection, botId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return {
          id: docSnap.id,
          ...docSnap.data(),
          createdAt: docSnap.data().createdAt?.toDate?.() || new Date(docSnap.data().createdAt),
          updatedAt: docSnap.data().updatedAt?.toDate?.() || new Date(docSnap.data().updatedAt || docSnap.data().createdAt)
        };
      } else {
        throw new Error('Bot not found');
      }
    } catch (error) {
      console.error('Error fetching bot:', error);
      throw error;
    }
  }

  /**
   * Create a new bot with enhanced speaking session configuration
   */
  async createBot(botData) {
    try {
      // Validate and structure bot data for speaking sessions
      const structuredBotData = this.structureBotData(botData);
      
      const docRef = await addDoc(collection(db, this.botsCollection), {
        ...structuredBotData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1,
        sessions: {
          total: 0,
          active: 0,
          completed: 0
        },
        performance: {
          averageDuration: 0,
          successRate: 0,
          customerSatisfaction: 0
        }
      });
      
      return {
        id: docRef.id,
        ...structuredBotData
      };
    } catch (error) {
      console.error('Error creating bot:', error);
      throw error;
    }
  }

  /**
   * Update bot configuration
   */
  async updateBot(botId, updates) {
    try {
      const structuredUpdates = this.structureBotData(updates);
      
      const docRef = doc(db, this.botsCollection, botId);
      await updateDoc(docRef, {
        ...structuredUpdates,
        updatedAt: serverTimestamp(),
        version: (await getDoc(docRef)).data()?.version + 1 || 1
      });
      
      return { id: botId, ...structuredUpdates };
    } catch (error) {
      console.error('Error updating bot:', error);
      throw error;
    }
  }

  /**
   * Delete a bot
   */
  async deleteBot(botId) {
    try {
      const docRef = doc(db, this.botsCollection, botId);
      await deleteDoc(docRef);
      return true;
    } catch (error) {
      console.error('Error deleting bot:', error);
      throw error;
    }
  }

  /**
   * Get active bots (bots that are currently enabled)
   */
  async getActiveBots() {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, this.botsCollection), 
          where('isActive', '==', true),
          orderBy('updatedAt', 'desc')
        )
      );
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error fetching active bots:', error);
      throw error;
    }
  }

  /**
   * Get bot sessions (active and recent)
   */
  async getBotSessions(botId = null, limit = 50) {
    try {
      let q = collection(db, this.sessionsCollection);
      
      if (botId) {
        q = query(q, where('botId', '==', botId));
      }
      
      q = query(q, orderBy('startTime', 'desc'), limit(limit));
      
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startTime: doc.data().startTime?.toDate?.() || new Date(doc.data().startTime),
        endTime: doc.data().endTime?.toDate?.() || (doc.data().endTime ? new Date(doc.data().endTime) : null)
      }));
    } catch (error) {
      console.error('Error fetching bot sessions:', error);
      throw error;
    }
  }

  /**
   * Get active bot sessions
   */
  async getActiveSessions() {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, this.sessionsCollection),
          where('status', '==', 'active'),
          orderBy('startTime', 'desc')
        )
      );
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startTime: doc.data().startTime?.toDate?.() || new Date(doc.data().startTime)
      }));
    } catch (error) {
      console.error('Error fetching active sessions:', error);
      return []; // Return empty array if error, as this is not critical
    }
  }

  /**
   * Create a bot session record
   */
  async createBotSession(sessionData) {
    try {
      const docRef = await addDoc(collection(db, this.sessionsCollection), {
        ...sessionData,
        startTime: serverTimestamp(),
        status: 'active',
        createdAt: serverTimestamp()
      });
      
      return docRef.id;
    } catch (error) {
      console.error('Error creating bot session:', error);
      throw error;
    }
  }

  /**
   * Update bot session
   */
  async updateBotSession(sessionId, updates) {
    try {
      const docRef = doc(db, this.sessionsCollection, sessionId);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
      
      return true;
    } catch (error) {
      console.error('Error updating bot session:', error);
      throw error;
    }
  }

  /**
   * End a bot session
   */
  async endBotSession(sessionId) {
    try {
      const docRef = doc(db, this.sessionsCollection, sessionId);
      await updateDoc(docRef, {
        status: 'ended',
        endTime: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      return true;
    } catch (error) {
      console.error('Error ending bot session:', error);
      throw error;
    }
  }

  /**
   * Listen to real-time bot session changes
   */
  subscribeToActiveSessions(callback) {
    const q = query(
      collection(db, this.sessionsCollection),
      where('status', '==', 'active'),
      orderBy('startTime', 'desc')
    );
    
    return onSnapshot(q, (querySnapshot) => {
      const sessions = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startTime: doc.data().startTime?.toDate?.() || new Date(doc.data().startTime)
      }));
      
      callback(sessions);
    });
  }

  /**
   * Get bot analytics
   */
  async getBotAnalytics(botId, timeRange = '7d') {
    try {
      // This would be implemented based on your analytics requirements
      // For now, returning mock data structure
      return {
        botId,
        timeRange,
        totalSessions: 0,
        averageDuration: 0,
        successRate: 0,
        customerSatisfaction: 0,
        mostCommonResponses: [],
        scriptPerformance: []
      };
    } catch (error) {
      console.error('Error fetching bot analytics:', error);
      throw error;
    }
  }

  /**
   * Structure bot data for enhanced speaking sessions
   */
  structureBotData(botData) {
    const structured = { ...botData };
    
    // Handle script formatting for speaking sessions
    if (structured.script && typeof structured.script === 'string') {
      const scriptLines = structured.script.split('\n').filter(line => line.trim());
      
      if (!structured.scriptSteps || !Array.isArray(structured.scriptSteps)) {
        structured.scriptSteps = scriptLines.map((line, index) => ({
          id: index + 1,
          message: line.trim(),
          expectedResponse: 'general',
          actions: ['continue'],
          timeout: 5000,
          retries: 2
        }));
      }
      
      // Create structured script object
      structured.script = {
        steps: structured.scriptSteps,
        welcome: scriptLines[0] || 'Hello! How can I help you today?',
        fallback: 'I didn\'t understand that. Could you please repeat?',
        goodbye: 'Thank you for your time. Have a great day!'
      };
    }
    
    // Ensure speech settings exist
    if (!structured.speechSettings) {
      structured.speechSettings = {
        enableSTT: true,
        sttConfidenceThreshold: 0.7,
        pauseBetweenSentences: 500,
        enableInterruption: false,
        maxSilenceTime: 3000
      };
    }
    
    // Ensure voice settings exist
    if (!structured.speakingRate) structured.speakingRate = 0.9;
    if (!structured.pitch) structured.pitch = 0.0;
    if (!structured.volumeGainDb) structured.volumeGainDb = 2.0;
    
    // Add session configuration
    if (!structured.sessionConfig) {
      structured.sessionConfig = {
        maxDuration: 600000, // 10 minutes
        autoEnd: true,
        transferOnFailure: true,
        recordSession: true
      };
    }
    
    return structured;
  }

  /**
   * Export bot configuration for backup/sharing
   */
  async exportBot(botId) {
    try {
      const bot = await this.getBotById(botId);
      return {
        ...bot,
        exportedAt: new Date().toISOString(),
        version: 'v1.0'
      };
    } catch (error) {
      console.error('Error exporting bot:', error);
      throw error;
    }
  }

  /**
   * Import bot configuration
   */
  async importBot(botConfig) {
    try {
      // Remove Firebase-specific fields
      const { id, createdAt, updatedAt, exportedAt, version, ...cleanConfig } = botConfig;
      
      return await this.createBot({
        ...cleanConfig,
        name: `${cleanConfig.name} (Imported)`,
        isActive: false // Start inactive for safety
      });
    } catch (error) {
      console.error('Error importing bot:', error);
      throw error;
    }
  }
}

export default new FirebaseBotService();
