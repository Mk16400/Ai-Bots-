import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// Firebase configuration for voicebotai-39243 project
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "AIzaSyBm8Q2c6X9kYK5FtYv4w-_dummy_api_key",
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "voicebotai-39243.firebaseapp.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "voicebotai-39243",
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "voicebotai-39243.appspot.com",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "123456789012",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "1:123456789012:web:dummy_app_id"
};

// Initialize Firebase
let app;
let db;
let auth;

try {
  app = initializeApp(firebaseConfig);
  
  // Initialize Firebase services
  db = getFirestore(app);
  auth = getAuth(app);
  
  console.log('✅ Firebase initialized successfully');
} catch (error) {
  console.warn('⚠️ Firebase initialization failed:', error);
  console.log('📝 Using mock Firebase services for development');
  
  // Create mock services for development
  db = {
    collection: () => ({
      getDocs: () => Promise.resolve({ docs: [] }),
      addDoc: () => Promise.resolve({ id: 'mock-id' })
    }),
    doc: () => ({
      getDoc: () => Promise.resolve({ exists: () => false }),
      updateDoc: () => Promise.resolve(),
      deleteDoc: () => Promise.resolve()
    })
  };
  
  auth = {
    currentUser: null,
    onAuthStateChanged: () => () => {}
  };
}

export { db, auth };
export default app;
