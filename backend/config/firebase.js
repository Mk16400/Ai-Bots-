const admin = require('firebase-admin');
const logger = require('../utils/logger');
// const localDataStore = require('../services/localDataStore');

let firebaseApp = null;
let firestore = null;
// let useLocalStorage = false;

const initializeFirebase = () => {
  try {
    if (firebaseApp) {
      logger.info('Firebase already initialized');
      return firebaseApp;
    }

    // Always use the new service account key file
    const serviceAccount = require('./voicebotai-39243-8dc1643e3e21.json');
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id
    });
    logger.info('Firebase initialized using service account JSON file');

    firestore = firebaseApp.firestore();
    logger.info('Firebase initialized successfully');
    return firebaseApp;
  } catch (error) {
    logger.error('Failed to initialize Firebase:', error);
    throw error; // Do not fallback to local storage, fail loudly
  }
};

const getFirestore = () => {
  if (!firestore) {
    throw new Error('Firebase not initialized. Call initializeFirebase first.');
  }
  return firestore;
};

const getFirebaseApp = () => {
  if (!firebaseApp) {
    throw new Error('Firebase not initialized. Call initializeFirebase first.');
  }
  return firebaseApp;
};

// Collection names
const COLLECTIONS = {
  BOTS: 'bots',
  AGENTS: 'agents',
  CAMPAIGNS: 'campaigns',
  SESSIONS: 'sessions',
  CALL_LOGS: 'call_logs',
  VOICE_CONFIGS: 'voice_configs',
  SCRIPTS: 'scripts',
  INTENTS: 'intents',
  BOT_ASSIGNMENTS: 'bot_assignments'
};

// Firestore helper functions
const createDocument = async (collection, data) => {
  try {
    const docRef = await firestore.collection(collection).add({
      ...data,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    logger.error(`Error creating document in ${collection}:`, error);
    throw error;
  }
};

const updateDocument = async (collection, docId, data) => {
  try {
    await firestore.collection(collection).doc(docId).update({
      ...data,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return true;
  } catch (error) {
    logger.error(`Error updating document ${docId} in ${collection}:`, error);
    throw error;
  }
};

const getDocument = async (collection, docId) => {
  try {
    const doc = await firestore.collection(collection).doc(docId).get();
    if (!doc.exists) {
      return null;
    }
    return { id: doc.id, ...doc.data() };
  } catch (error) {
    logger.error(`Error getting document ${docId} from ${collection}:`, error);
    throw error;
  }
};

const getDocuments = async (collection, filters = []) => {
  try {
    let query = firestore.collection(collection);
    // Apply filters
    filters.forEach(filter => {
      query = query.where(filter.field, filter.operator, filter.value);
    });
    const snapshot = await query.get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    logger.error(`Error getting documents from ${collection}:`, error);
    throw error;
  }
};

const deleteDocument = async (collection, docId) => {
  try {
    await firestore.collection(collection).doc(docId).delete();
    return true;
  } catch (error) {
    logger.error(`Error deleting document ${docId} from ${collection}:`, error);
    throw error;
  }
};

module.exports = {
  initializeFirebase,
  getFirestore,
  getFirebaseApp,
  COLLECTIONS,
  createDocument,
  updateDocument,
  getDocument,
  getDocuments,
  deleteDocument
};
