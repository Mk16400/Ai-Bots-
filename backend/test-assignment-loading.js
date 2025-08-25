#!/usr/bin/env node

/**
 * Test script to verify bot assignment loading functionality
 */

require('dotenv').config();

const { initializeFirebase } = require('./config/firebase');
const { initializeGoogleCloud } = require('./config/googleCloud');
const botAssignmentService = require('./services/botAssignmentService');

async function testAssignmentLoading() {
  try {
    console.log('🔄 Testing bot assignment loading...\n');
    
    // Initialize services
    console.log('1️⃣ Initializing services...');
    initializeFirebase();
    initializeGoogleCloud();
    console.log('   ✅ Services initialized');
    
    // Check initial state
    console.log('\n2️⃣ Checking initial assignment state...');
    console.log('   📊 Active assignments in memory:', botAssignmentService.activeAssignments.size);
    
    // Test loading assignments from database
    console.log('\n3️⃣ Loading assignments from database...');
    const loadResult = await botAssignmentService.initializeAssignments();
    console.log('   📊 Load result:', loadResult);
    
    // Check final state
    console.log('\n4️⃣ Checking final assignment state...');
    console.log('   📊 Active assignments after loading:', botAssignmentService.activeAssignments.size);
    
    // List all loaded assignments
    if (botAssignmentService.activeAssignments.size > 0) {
      console.log('\n📋 Loaded assignments:');
      for (const [id, assignment] of botAssignmentService.activeAssignments.entries()) {
        console.log(`   🤖 ${id}: Agent ${assignment.agentId} → Bot ${assignment.botId} (Status: ${assignment.status})`);
        if (assignment.agentLoginInfo) {
          console.log(`      🔐 Login: ${assignment.agentLoginInfo.sessionId ? 'Has Session' : 'No Session'}`);
        }
      }
    }
    
    console.log('\n✅ Assignment loading test complete!');
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Assignment loading test failed:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

// Run the test
testAssignmentLoading();
