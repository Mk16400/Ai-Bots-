#!/usr/bin/env node

require('dotenv').config();
const jwt = require('jsonwebtoken');

// Import services
const vicidialService = require('./services/vicidialService');
const logger = require('./utils/logger');

async function testUsers() {
  console.log('🧪 Testing Users Retrieval...\n');
  
  try {
    const sessionId = `test-users-${Date.now()}`;
    
    // Login first
    console.log('📝 Logging in...');
    await vicidialService.loginAdmin(
      sessionId,
      process.env.VICIDIAL_ADMIN_USER,
      process.env.VICIDIAL_ADMIN_PASSWORD
    );
    console.log('✅ Login successful\n');
    
    // Get users
    console.log('👥 Fetching users...');
    const users = await vicidialService.getAgents(sessionId);
    
    console.log(`\n✅ Found ${users.length} users:`);
    users.forEach((user, index) => {
      console.log(`${index + 1}. ID: ${user.id}, Name: ${user.fullName || user.name}, Level: ${user.level}, Group: ${user.group}, Admin: ${user.isAdmin ? 'Yes' : 'No'}, Status: ${user.status}`);
    });
    
    // Cleanup
    await vicidialService.cleanup();
    console.log('\n✅ Test completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    await vicidialService.cleanup();
  }
}

testUsers();
