# Bot Speech Analysis Tool Guide

## Purpose
This tool determines whether a bot is using **scripted responses** or generating **natural speech** by analyzing response patterns, edge case handling, and contextual understanding.

## Quick Start

### Basic Usage
```powershell
node bot_speech_analysis_test.js YOUR_BOT_ID YOUR_AUTH_TOKEN
```

### Demo Mode (for testing the tool itself)
```powershell
node bot_speech_analysis_test.js demo-bot demo-token
```

## What the Tool Tests

### 1. **Response Variations** (50% weight)
- Tests similar questions with different phrasing
- Measures response similarity using Levenshtein distance
- **High similarity (>80%)**: Likely scripted
- **Moderate similarity (50-80%)**: Mixed approach
- **Low similarity (<50%)**: Likely natural

### 2. **Edge Case Handling** (25% weight)
- Tests unusual/creative questions unlikely to be scripted
- Examples:
  - "What's the weather like on Mars today?"
  - "Why do elephants forget where they put their keys?"
- **Generic responses**: Indicates scripted bot
- **Creative responses**: Indicates natural generation

### 3. **Contextual Understanding** (25% weight)
- Tests if bot maintains conversation context
- Sends initial statement, then follow-up question
- **Good context retention**: Natural speech indicators
- **Poor context retention**: Scripted indicators

## Understanding the Results

### Output Interpretation

```
📝 Response Variations: DIVERSE (Natural indicators)
🎯 Edge Case Handling: POOR (Scripted indicators)  
🧠 Contextual Understanding: GOOD (Natural indicators)
```

### Final Verdicts

- **✅ NATURAL**: Bot generates responses dynamically
- **❌ SCRIPTED**: Bot uses pre-written responses
- **⚠️ MIXED**: Combination of templates and generation

## Customization

### Modify Test Questions
Edit these arrays in the script:

```javascript
this.testQuestions = [
  {
    group: 'greeting',
    variations: [
      "Hello, how are you?",
      "Hi there, how's it going?",
      // Add your own variations
    ]
  }
];
```

### Change API Endpoints
```javascript
this.backend_url = 'http://your-backend:5000';
this.bot_service_url = 'http://your-bot-service:3001';
```

### Custom Scoring
Modify the scoring logic in `generateAnalysis()` method:

```javascript
// Response variation scoring
if (overallSimilarity > 75) {
  scriptedScore += 3;  // Adjust weight
} else if (overallSimilarity > 50) {
  scriptedScore += 1;
  naturalScore += 1;
} else {
  naturalScore += 3;
}
```

## Integration with Your Bot API

### Required API Endpoint
Your bot service needs this endpoint:
```
POST /api/bot/{botId}/chat
Headers: Authorization: Bearer {token}
Body: {
  "message": "user message",
  "sessionId": "unique_session_id"
}
Response: {
  "response": "bot response text"
}
```

### Alternative Response Fields
The tool looks for response in this order:
1. `response.data.response`
2. `response.data.message`
3. Falls back to simulation mode

## Troubleshooting

### Common Issues

#### "Cannot find module 'axios'"
```powershell
npm install axios
```

#### "API call failed"
- The tool automatically falls back to simulation mode
- Update API endpoints in the constructor
- Check if your bot service is running

#### No contextual understanding detected
- Ensure your bot maintains session state
- Check if the sessionId is being used properly
- Test manually with context-dependent questions

### Debug Mode
Add console.log statements in `queryBot()` method:
```javascript
console.log('Sending to bot:', message);
console.log('Bot response:', response.data);
```

## Advanced Usage

### Batch Testing Multiple Bots
```javascript
const analyzer = new BotSpeechAnalyzer();
const bots = ['bot1', 'bot2', 'bot3'];
for (const botId of bots) {
  await analyzer.runAnalysis(botId, token);
}
```

### Integration with CI/CD
```javascript
const report = require('./bot-analysis-report.json');
if (report.summary.verdict === 'SCRIPTED' && report.summary.scriptedScore > 5) {
  process.exit(1); // Fail the build
}
```

## Output Files

### `bot-analysis-report.json`
Contains detailed analysis including:
- Response similarity scores
- Individual question/response pairs  
- Timing information
- Verdict reasoning

### Sample Report Structure
```json
{
  "summary": {
    "overallSimilarity": "50.9",
    "edgeResults": {
      "naturalPercentage": 0,
      "naturalResponses": 0,
      "genericResponses": 5
    },
    "contextPercentage": "100.0",
    "verdict": "MIXED"
  }
}
```

## Best Practices

### For Testing Bots
1. **Test multiple times** - Results can vary
2. **Use diverse questions** - Modify test sets for your domain
3. **Manual verification** - Always verify automated results
4. **Consider context** - Some bots intentionally use scripts for consistency

### For Bot Development
1. **Mix approaches** - Use templates with variable content
2. **Handle edge cases** - Provide fallback responses
3. **Maintain context** - Implement session management
4. **Regular testing** - Monitor response patterns over time
