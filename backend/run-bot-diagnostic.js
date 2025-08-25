#!/usr/bin/env node

/**
 * Bot Speaking Diagnostic Test Runner
 * 
 * This script runs a comprehensive diagnostic to identify why bots
 * are not speaking during calls and why calls are dying.
 * 
 * Usage: node run-bot-diagnostic.js
 */

const path = require('path');
const fs = require('fs');

// Load environment variables
require('dotenv').config();

// Initialize logging
const logger = require('./utils/logger');

async function runDiagnostic() {
  try {
    console.log('🤖 Starting Bot Speaking Diagnostic Test...\n');
    
    // Ensure temp directory exists
    const tempDir = path.join(__dirname, 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
      console.log('📁 Created temp directory');
    }
    
    // Import and run diagnostic
    const BotSpeakingDiagnostic = require('./diagnostics/bot-speaking-test');
    const diagnostic = new BotSpeakingDiagnostic();
    
    const results = await diagnostic.runAllTests();
    
    // Display summary
    console.log('\n' + '='.repeat(50));
    console.log('🎯 DIAGNOSTIC SUMMARY');
    console.log('='.repeat(50));
    
    const totalTests = results.summary.passed + results.summary.failed + results.summary.warnings;
    const successRate = Math.round((results.summary.passed / totalTests) * 100);
    
    console.log(`📊 Overall Success Rate: ${successRate}%`);
    console.log(`✅ Passed: ${results.summary.passed}`);
    console.log(`❌ Failed: ${results.summary.failed}`);
    console.log(`⚠️  Warnings: ${results.summary.warnings}`);
    
    // Determine overall health
    let overallHealth, healthEmoji, recommendation;
    
    if (results.summary.failed === 0) {
      overallHealth = 'HEALTHY';
      healthEmoji = '🟢';
      recommendation = 'Bot system appears to be functioning correctly. If calls are still not working, check network connectivity and Asterisk configuration.';
    } else if (results.summary.failed <= 2) {
      overallHealth = 'WARNING';
      healthEmoji = '🟡';
      recommendation = 'Minor issues detected that may affect bot performance. Review failed tests and address issues.';
    } else {
      overallHealth = 'CRITICAL';
      healthEmoji = '🔴';
      recommendation = 'Critical issues detected that will prevent bots from speaking. Address failed tests immediately.';
    }
    
    console.log(`\n${healthEmoji} System Health: ${overallHealth}`);
    console.log(`💡 Recommendation: ${recommendation}`);
    
    // Show critical failures
    const criticalFailures = results.tests.filter(test => 
      !test.passed && !test.warning && 
      ['TTS_GENERATION', 'BOT_ASSIGNMENTS', 'AMI_CONNECTION', 'BOT_CONVERSATION_FLOW'].includes(test.test)
    );
    
    if (criticalFailures.length > 0) {
      console.log('\n🚨 CRITICAL ISSUES THAT PREVENT BOT SPEAKING:');
      criticalFailures.forEach((failure, index) => {
        console.log(`   ${index + 1}. ${failure.test}: ${failure.message}`);
      });
      
      console.log('\n🔧 TROUBLESHOOTING STEPS:');
      
      if (criticalFailures.some(f => f.test === 'TTS_GENERATION')) {
        console.log('   • Check Google Cloud TTS credentials and API key');
        console.log('   • Verify internet connectivity to Google Cloud services');
      }
      
      if (criticalFailures.some(f => f.test === 'BOT_ASSIGNMENTS')) {
        console.log('   • Ensure bot assignments are active and configured');
        console.log('   • Verify agents are logged in and available');
      }
      
      if (criticalFailures.some(f => f.test === 'AMI_CONNECTION')) {
        console.log('   • Check Asterisk Manager Interface connection');
        console.log('   • Verify AMI credentials and network connectivity');
      }
      
      if (criticalFailures.some(f => f.test === 'BOT_CONVERSATION_FLOW')) {
        console.log('   • Check bot scripts and welcome message configuration');
        console.log('   • Verify TTS synthesis is working for bot messages');
      }
    }
    
    // Show next steps
    console.log('\n📋 DETAILED REPORT:');
    console.log('   • Check console output above for detailed test results');
    console.log('   • Run via API: GET /api/debug/bot-speaking-diagnostic');
    console.log('   • Quick status: GET /api/debug/bot-status-quick');
    
    // Save results to file
    const reportFile = path.join(tempDir, `bot-diagnostic-${Date.now()}.json`);
    fs.writeFileSync(reportFile, JSON.stringify(results, null, 2));
    console.log(`   • Full results saved to: ${reportFile}`);
    
    console.log('\n' + '='.repeat(50));
    
    // Exit with appropriate code
    process.exit(results.summary.failed > 3 ? 1 : 0);
    
  } catch (error) {
    console.error('\n❌ Diagnostic test failed to run:');
    console.error(error.message);
    console.error('\nStack trace:');
    console.error(error.stack);
    
    logger.error('Bot diagnostic runner failed:', error);
    process.exit(1);
  }
}

// Handle process signals gracefully
process.on('SIGINT', () => {
  console.log('\n\n⏹️  Diagnostic interrupted by user');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n⏹️  Diagnostic terminated');
  process.exit(0);
});

// Run if this script is executed directly
if (require.main === module) {
  runDiagnostic();
}

module.exports = { runDiagnostic };
