/**
 * Simple script to start the server in background
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting server in background...');

const serverPath = path.join(__dirname, 'server.js');
const serverProcess = spawn('node', [serverPath], {
  detached: true,
  stdio: ['ignore', 'ignore', 'ignore'],
  cwd: __dirname,
  env: { ...process.env, NODE_ENV: 'development' }
});

serverProcess.unref();

console.log(`✅ Server started in background with PID: ${serverProcess.pid}`);
console.log('⏳ Waiting 15 seconds for server to fully initialize...');

setTimeout(() => {
  console.log('🎯 Server should be ready now!');
  console.log('🔍 You can check status with: curl http://localhost:5000/api/health');
  process.exit(0);
}, 15000);
