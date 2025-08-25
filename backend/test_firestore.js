const admin = require('firebase-admin');
const serviceAccount = require('./voicebotai-39243-8dc1643e3e21.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id
});

const db = admin.firestore();

Promise.all([
  db.collection('bots').get()
    .then(s => console.log('Bots:', s.size))
    .catch(e => console.error('Bots error:', e)),
  db.collection('bot_assignments').get()
    .then(s => console.log('Assignments:', s.size))
    .catch(e => console.error('Assignments error:', e))
]); 