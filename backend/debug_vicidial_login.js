const puppeteer = require('puppeteer');

async function debugVicidialLogin() {
  console.log('🔍 Debugging Vicidial Login...');
  console.log('==============================');
  
  const browser = await puppeteer.launch({
    headless: false, // Show browser for debugging
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('1. Navigating to Vicidial admin URL...');
    await page.goto('https://allegientlead.dialerhosting.com/A11EgIeNt/admin.php', { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });
    
    console.log('2. Page loaded, checking content...');
    
    // Get page title
    const title = await page.title();
    console.log('Page title:', title);
    
    // Get page URL
    const url = page.url();
    console.log('Current URL:', url);
    
    // Take screenshot
    await page.screenshot({ path: 'vicidial_debug.png' });
    console.log('Screenshot saved as vicidial_debug.png');
    
    // Get page content
    const content = await page.content();
    console.log('Page content length:', content.length);
    console.log('Page content preview:', content.substring(0, 500));
    
    // Check for form elements
    const inputs = await page.$$('input');
    console.log('Input elements found:', inputs.length);
    
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      const type = await input.evaluate(el => el.type);
      const name = await input.evaluate(el => el.name);
      const id = await input.evaluate(el => el.id);
      const placeholder = await input.evaluate(el => el.placeholder);
      
      console.log(`Input ${i + 1}:`, { type, name, id, placeholder });
    }
    
    // Check for buttons
    const buttons = await page.$$('button, input[type="submit"]');
    console.log('Button elements found:', buttons.length);
    
    for (let i = 0; i < buttons.length; i++) {
      const button = buttons[i];
      const type = await button.evaluate(el => el.type);
      const value = await button.evaluate(el => el.value);
      const textContent = await button.evaluate(el => el.textContent);
      
      console.log(`Button ${i + 1}:`, { type, value, textContent });
    }
    
    // Check for forms
    const forms = await page.$$('form');
    console.log('Form elements found:', forms.length);
    
    if (forms.length > 0) {
      const form = forms[0];
      const action = await form.evaluate(el => el.action);
      const method = await form.evaluate(el => el.method);
      console.log('First form:', { action, method });
    }
    
    // Check if there's a redirect or login error
    if (content.includes('Login incorrect') || content.includes('BAD')) {
      console.log('❌ Login page shows error message');
      console.log('This might mean:');
      console.log('1. Credentials are incorrect');
      console.log('2. Need to access login page first');
      console.log('3. Session/cookie requirements');
    }
    
    // Wait for manual inspection
    console.log('\\nWaiting 10 seconds for manual inspection...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await browser.close();
  }
}

debugVicidialLogin();
