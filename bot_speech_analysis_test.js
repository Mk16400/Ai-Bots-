#!/usr/bin/env node

/**
 * Bot Speech Analysis Test
 * Detects whether a bot is using scripted responses or generating natural speech
 */

const axios = require('axios');
const fs = require('fs');

class BotSpeechAnalyzer {
  constructor(config = {}) {
    this.backend_url = config.backend_url || 'http://localhost:5000';
    this.bot_service_url = config.bot_service_url || 'http://localhost:3001';
    this.testResults = [];
    this.similarities = [];
    
    // Test questions designed to detect scripted responses
    this.testQuestions = [
      // Similar meaning, different phrasing
      {
        group: 'greeting',
        variations: [
          "Hello, how are you?",
          "Hi there, how's it going?", 
          "Hey, what's up?",
          "Good morning, how are you doing?"
        ]
      },
      {
        group: 'help_request',
        variations: [
          "Can you help me?",
          "I need assistance",
          "Could you give me a hand?",
          "I require some help"
        ]
      },
      {
        group: 'product_info',
        variations: [
          "Tell me about your products",
          "What do you sell?",
          "What products are available?",
          "Can you show me your offerings?"
        ]
      },
      {
        group: 'pricing',
        variations: [
          "How much does it cost?",
          "What's the price?",
          "How expensive is it?",
          "What are your rates?"
        ]
      }
    ];

    // Edge case questions unlikely to be scripted
    this.edgeCaseQuestions = [
      "What's the weather like on Mars today?",
      "Can you recommend a good recipe for chocolate cake made with unicorn tears?",
      "Why do elephants have such good memory but forget where they put their keys?",
      "If a tree falls in a forest and no one is around, does it make a sound on Jupiter?",
      "What would happen if we replaced all the water in the ocean with orange juice?"
    ];

    // Follow-up questions that test contextual understanding
    this.contextualQuestions = [
      {
        initial: "I'm interested in buying a car",
        followUp: "What color would you recommend for that car?"
      },
      {
        initial: "I work in the tech industry",
        followUp: "What programming languages do you think I should learn?"
      },
      {
        initial: "I'm planning a vacation to Japan",
        followUp: "When would be the best season for that trip?"
      }
    ];
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const colors = {
      success: '\x1b[32m✅',
      error: '\x1b[31m❌',
      warning: '\x1b[33m⚠️',
      info: '\x1b[36mℹ️',
      analysis: '\x1b[35m🔍'
    };
    
    console.log(`${colors[type] || colors.info} [${timestamp}] ${message}\x1b[0m`);
    
    this.testResults.push({
      timestamp,
      message,
      type
    });
  }

  // Simulate bot interaction (replace with actual bot API call)
  async queryBot(botId, message, token) {
    try {
      // Replace this with your actual bot interaction endpoint
      const response = await axios.post(`${this.bot_service_url}/api/bot/${botId}/chat`, {
        message: message,
        sessionId: `test_session_${Date.now()}`
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      return response.data.response || response.data.message || 'No response';
    } catch (error) {
      // Fallback for testing - simulate responses
      this.log(`API call failed, using simulation: ${error.message}`, 'warning');
      return this.simulateBotResponse(message);
    }
  }

  // Simulate bot responses for testing purposes
  simulateBotResponse(message) {
    const lowerMessage = message.toLowerCase();
    
    // Simulate scripted responses
    if (lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
      return "Hello! How can I assist you today?";
    }
    if (lowerMessage.includes('help')) {
      return "I'm here to help! What do you need assistance with?";
    }
    if (lowerMessage.includes('product')) {
      return "We offer a wide range of high-quality products to meet your needs.";
    }
    if (lowerMessage.includes('price') || lowerMessage.includes('cost')) {
      return "Our pricing is competitive and varies by product. Please contact our sales team for detailed pricing information.";
    }
    
    // Simulate poor handling of edge cases (typical of scripted bots)
    return "I'm sorry, I don't understand. Could you please rephrase your question?";
  }

  // Calculate text similarity using Levenshtein distance
  calculateSimilarity(str1, str2) {
    const matrix = [];
    const len1 = str1.length;
    const len2 = str2.length;

    for (let i = 0; i <= len2; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= len1; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= len2; i++) {
      for (let j = 1; j <= len1; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    const maxLength = Math.max(len1, len2);
    return ((maxLength - matrix[len2][len1]) / maxLength) * 100;
  }

  async testResponseVariations(botId, token) {
    this.log('Testing response variations for similar questions...', 'analysis');
    
    for (const questionGroup of this.testQuestions) {
      this.log(`Testing ${questionGroup.group} variations`, 'info');
      const responses = [];
      
      for (const question of questionGroup.variations) {
        const response = await this.queryBot(botId, question, token);
        responses.push({
          question,
          response,
          responseLength: response.length,
          wordCount: response.split(' ').length
        });
        
        // Add delay to avoid rate limiting
        await this.delay(1000);
      }
      
      // Analyze response similarities
      const similarities = [];
      for (let i = 0; i < responses.length; i++) {
        for (let j = i + 1; j < responses.length; j++) {
          const similarity = this.calculateSimilarity(responses[i].response, responses[j].response);
          similarities.push({
            question1: responses[i].question,
            question2: responses[j].question,
            response1: responses[i].response,
            response2: responses[j].response,
            similarity: similarity
          });
        }
      }
      
      const avgSimilarity = similarities.reduce((sum, s) => sum + s.similarity, 0) / similarities.length;
      this.similarities.push({
        group: questionGroup.group,
        avgSimilarity,
        similarities,
        responses
      });
      
      if (avgSimilarity > 80) {
        this.log(`${questionGroup.group}: HIGH similarity (${avgSimilarity.toFixed(1)}%) - Likely SCRIPTED`, 'warning');
      } else if (avgSimilarity > 50) {
        this.log(`${questionGroup.group}: MODERATE similarity (${avgSimilarity.toFixed(1)}%) - Partially scripted`, 'info');
      } else {
        this.log(`${questionGroup.group}: LOW similarity (${avgSimilarity.toFixed(1)}%) - Likely NATURAL`, 'success');
      }
    }
  }

  async testEdgeCases(botId, token) {
    this.log('Testing edge case handling...', 'analysis');
    
    let naturalResponses = 0;
    let genericResponses = 0;
    
    for (const question of this.edgeCaseQuestions) {
      const response = await this.queryBot(botId, question, token);
      
      // Check for generic "I don't understand" type responses
      const genericPhrases = [
        "i don't understand",
        "could you rephrase",
        "i'm sorry",
        "please rephrase",
        "i didn't get that",
        "can you clarify"
      ];
      
      const isGeneric = genericPhrases.some(phrase => 
        response.toLowerCase().includes(phrase)
      );
      
      if (isGeneric) {
        genericResponses++;
        this.log(`Generic response to: "${question}"`, 'warning');
      } else {
        naturalResponses++;
        this.log(`Creative response to: "${question}"`, 'success');
      }
      
      await this.delay(1000);
    }
    
    const naturalPercentage = (naturalResponses / this.edgeCaseQuestions.length) * 100;
    
    if (naturalPercentage < 20) {
      this.log(`Edge case handling: ${naturalPercentage.toFixed(1)}% natural - Likely SCRIPTED`, 'error');
    } else if (naturalPercentage < 60) {
      this.log(`Edge case handling: ${naturalPercentage.toFixed(1)}% natural - MIXED approach`, 'warning');
    } else {
      this.log(`Edge case handling: ${naturalPercentage.toFixed(1)}% natural - Likely NATURAL`, 'success');
    }
    
    return { naturalPercentage, naturalResponses, genericResponses };
  }

  async testContextualUnderstanding(botId, token) {
    this.log('Testing contextual understanding...', 'analysis');
    
    let contextuallyCorrect = 0;
    
    for (const test of this.contextualQuestions) {
      // Send initial context
      await this.queryBot(botId, test.initial, token);
      await this.delay(1000);
      
      // Send follow-up that requires context
      const followUpResponse = await this.queryBot(botId, test.followUp, token);
      
      // Simple check: does the response reference the context?
      const contextKeywords = test.initial.toLowerCase().match(/\b\w+\b/g) || [];
      const responseContainsContext = contextKeywords.some(keyword => 
        followUpResponse.toLowerCase().includes(keyword) ||
        this.isContextuallyRelevant(test.initial, followUpResponse)
      );
      
      if (responseContainsContext) {
        contextuallyCorrect++;
        this.log(`Contextual understanding: GOOD for "${test.initial}" -> "${test.followUp}"`, 'success');
      } else {
        this.log(`Contextual understanding: POOR for "${test.initial}" -> "${test.followUp}"`, 'warning');
      }
      
      await this.delay(1000);
    }
    
    const contextPercentage = (contextuallyCorrect / this.contextualQuestions.length) * 100;
    return contextPercentage;
  }

  isContextuallyRelevant(context, response) {
    // Simple relevance check - can be enhanced with NLP
    const contextWords = context.toLowerCase().split(' ');
    const responseWords = response.toLowerCase().split(' ');
    
    const relevantWords = ['car', 'tech', 'programming', 'japan', 'vacation', 'travel'];
    return relevantWords.some(word => 
      contextWords.includes(word) && responseWords.includes(word)
    );
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async runAnalysis(botId, token) {
    this.log('🔍 Starting Bot Speech Analysis', 'analysis');
    this.log(`Analyzing bot ID: ${botId}`, 'info');
    
    try {
      // Test 1: Response variations
      await this.testResponseVariations(botId, token);
      
      // Test 2: Edge cases
      const edgeResults = await this.testEdgeCases(botId, token);
      
      // Test 3: Contextual understanding
      const contextPercentage = await this.testContextualUnderstanding(botId, token);
      
      // Generate final analysis
      this.generateAnalysis(edgeResults, contextPercentage);
      
    } catch (error) {
      this.log(`Analysis failed: ${error.message}`, 'error');
    }
  }

  generateAnalysis(edgeResults, contextPercentage) {
    console.log('\n' + '='.repeat(80));
    console.log('🤖 BOT SPEECH ANALYSIS REPORT');
    console.log('='.repeat(80));
    
    // Calculate overall similarity
    const overallSimilarity = this.similarities.reduce((sum, s) => sum + s.avgSimilarity, 0) / this.similarities.length;
    
    // Scoring system
    let scriptedScore = 0;
    let naturalScore = 0;
    
    // Response variation scoring
    if (overallSimilarity > 75) {
      scriptedScore += 3;
      console.log('📝 Response Variations: HIGHLY SIMILAR (Scripted indicators)');
    } else if (overallSimilarity > 50) {
      scriptedScore += 1;
      naturalScore += 1;
      console.log('📝 Response Variations: MODERATELY SIMILAR (Mixed approach)');
    } else {
      naturalScore += 3;
      console.log('📝 Response Variations: DIVERSE (Natural indicators)');
    }
    
    // Edge case scoring
    if (edgeResults.naturalPercentage < 30) {
      scriptedScore += 2;
      console.log('🎯 Edge Case Handling: POOR (Scripted indicators)');
    } else if (edgeResults.naturalPercentage < 70) {
      scriptedScore += 1;
      naturalScore += 1;
      console.log('🎯 Edge Case Handling: MODERATE (Mixed approach)');
    } else {
      naturalScore += 2;
      console.log('🎯 Edge Case Handling: GOOD (Natural indicators)');
    }
    
    // Contextual understanding scoring
    if (contextPercentage < 30) {
      scriptedScore += 2;
      console.log('🧠 Contextual Understanding: POOR (Scripted indicators)');
    } else if (contextPercentage < 70) {
      scriptedScore += 1;
      naturalScore += 1;
      console.log('🧠 Contextual Understanding: MODERATE (Mixed approach)');
    } else {
      naturalScore += 2;
      console.log('🧠 Contextual Understanding: GOOD (Natural indicators)');
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('📊 ANALYSIS SUMMARY:');
    console.log(`📈 Response Similarity: ${overallSimilarity.toFixed(1)}%`);
    console.log(`🎯 Edge Case Natural Responses: ${edgeResults.naturalPercentage.toFixed(1)}%`);
    console.log(`🧠 Contextual Understanding: ${contextPercentage.toFixed(1)}%`);
    
    // Final verdict
    console.log('\n🎯 FINAL VERDICT:');
    if (scriptedScore > naturalScore + 1) {
      console.log('❌ Bot is likely using SCRIPTED responses');
      console.log('   - High similarity in responses to similar questions');
      console.log('   - Poor handling of unexpected questions');
      console.log('   - Limited contextual understanding');
    } else if (naturalScore > scriptedScore + 1) {
      console.log('✅ Bot is likely generating NATURAL responses');
      console.log('   - Varied responses to similar questions');
      console.log('   - Good handling of edge cases');
      console.log('   - Maintains conversational context');
    } else {
      console.log('⚠️  Bot uses a MIXED approach');
      console.log('   - Some scripted elements with natural generation');
      console.log('   - May use templates with variable content');
    }
    
    console.log('\n📄 Detailed results saved to bot-analysis-report.json');
    
    // Save detailed report
    const report = {
      summary: {
        overallSimilarity: overallSimilarity.toFixed(1),
        edgeResults,
        contextPercentage: contextPercentage.toFixed(1),
        scriptedScore,
        naturalScore,
        verdict: scriptedScore > naturalScore + 1 ? 'SCRIPTED' : 
                naturalScore > scriptedScore + 1 ? 'NATURAL' : 'MIXED'
      },
      detailedResults: {
        similarities: this.similarities,
        testResults: this.testResults
      },
      timestamp: new Date().toISOString()
    };
    
    fs.writeFileSync('bot-analysis-report.json', JSON.stringify(report, null, 2));
  }
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const botId = args[0] || 'test-bot-id';
  const token = args[1] || 'test-token';
  
  console.log('🤖 Bot Speech Analysis Tool');
  console.log(`Usage: node bot_speech_analysis_test.js [botId] [authToken]`);
  console.log(`Testing bot: ${botId}\n`);
  
  const analyzer = new BotSpeechAnalyzer();
  analyzer.runAnalysis(botId, token).catch(error => {
    console.error('❌ Analysis failed:', error);
    process.exit(1);
  });
}

module.exports = BotSpeechAnalyzer;
