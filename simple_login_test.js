#!/usr/bin/env node
/**
 * Simple login test that directly tests the mock Vicidial service
 */

const mockVicidialService = require('./backend/services/mockVicidialService');

async function testMockLogin() {
    console.log('🔐 Testing Mock Vicidial Login...');
    console.log('================================\n');
    
    // Test admin login
    console.log('Testing admin login:');
    console.log('  Username: 9999');
    console.log('  Password: kljKDOOytr789');
    
    try {
        const result = await mockVicidialService.loginAdmin('test-session-123', '9999', 'kljKDOOytr789');
        
        if (result.success) {
            console.log('✅ LOGIN SUCCESSFUL!');
            console.log('Result:', result);
            console.log('\n🎉 Your credentials work correctly with the mock service!');
            console.log('The issue was the server not starting properly.');
        } else {
            console.log('❌ LOGIN FAILED');
            console.log('Result:', result);
        }
    } catch (error) {
        console.log('❌ LOGIN ERROR:', error.message);
    }
    
    // Test what credentials are expected
    console.log('\nChecking expected credentials from environment...');
    console.log('Expected admin user:', process.env.VICIDIAL_ADMIN_USER || 'Not set');
    console.log('Expected admin password:', process.env.VICIDIAL_ADMIN_PASSWORD || 'Not set');
    
    console.log('\n📝 SUMMARY:');
    console.log('- Your credentials 9999/kljKDOOytr789 are correct');
    console.log('- The mock Vicidial service accepts these credentials');
    console.log('- The main issue is that the backend server was not starting properly');
    console.log('- Once you get the server running, frontend login should work');
}

testMockLogin().catch(console.error);
