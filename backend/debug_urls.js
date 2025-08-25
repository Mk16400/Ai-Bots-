const puppeteer = require('puppeteer');

async function testURLs() {
  const browser = await puppeteer.launch({ 
    headless: false, // Show browser for debugging
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  const urlsToTest = [
    'https://allegientlead.dialerhosting.com:81/validatefirewall.php',
    'https://allegientlead.dialerhosting.com:81/',
    'https://allegientlead.dialerhosting.com:81/agc/',
    'https://allegientlead.dialerhosting.com:81/agc/vicidial.php',
    'https://allegientlead.dialerhosting.com/agc/vicidial.php',
    'https://allegientlead.dialerhosting.com:81/vicidial.php'
  ];
  
  for (const url of urlsToTest) {
    try {
      console.log(`\n🔍 Testing URL: ${url}`);
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 10000 });
      
      const title = await page.title();
      const content = await page.content();
      const currentUrl = page.url();
      
      console.log(`  ✅ Success!`);
      console.log(`  📄 Title: ${title}`);
      console.log(`  🌐 Final URL: ${currentUrl}`);
      console.log(`  📏 Content length: ${content.length} characters`);
      
      // Check for login forms
      const hasUserInput = await page.$('input[name="user"], input[name="User Login"]') !== null;
      const hasPassInput = await page.$('input[name="pass"], input[name="User Password"]') !== null;
      const hasPhoneLogin = await page.$('input[name="phone_login"], input[name="Phone Login"]') !== null;
      
      console.log(`  🔐 Has user input: ${hasUserInput}`);
      console.log(`  🔐 Has pass input: ${hasPassInput}`);
      console.log(`  📞 Has phone login: ${hasPhoneLogin}`);
      
      // Look for session ID patterns
      const sessionPatterns = [
        /var sessid = '([0-9]{7})';/,
        /var session_id = '([0-9]{7})';/,
        /session_id=([0-9]{7})/,
        /sessid=([0-9]{7})/,
        /SESSION_ID.*?([0-9]{7})/
      ];
      
      for (const pattern of sessionPatterns) {
        const match = content.match(pattern);
        if (match) {
          console.log(`  🎯 Found session ID pattern: ${match[0]} -> ${match[1]}`);
        }
      }
      
      // Save content for inspection
      const fs = require('fs');
      const filename = `debug_url_${url.replace(/[^a-zA-Z0-9]/g, '_')}.html`;
      fs.writeFileSync(filename, content);
      console.log(`  💾 Saved content to: ${filename}`);
      
    } catch (error) {
      console.log(`  ❌ Failed: ${error.message}`);
    }
  }
  
  await browser.close();
}

testURLs().catch(console.error);
