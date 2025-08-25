require('dotenv').config();
const puppeteer = require('puppeteer');

async function debugVicidial() {
  console.log('🔍 Debugging Vicidial Page Structure...');
  
  const browser = await puppeteer.launch({
    headless: false, // Show browser for debugging
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('\n📱 Testing Admin URL...');
    await page.goto(process.env.VICIDIAL_ADMIN_URL, { waitUntil: 'networkidle2' });
    
    // Wait a bit for the page to load
    await page.waitForTimeout(3000);
    
    console.log('Current URL:', page.url());
    
    // Get page title
    const title = await page.title();
    console.log('Page title:', title);
    
    // Get page content
    const content = await page.content();
    console.log('Page content length:', content.length);
    console.log('Page content preview:', content.substring(0, 1000));
    
    // Try to find all form elements
    const formElements = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      const buttons = Array.from(document.querySelectorAll('button'));
      const forms = Array.from(document.querySelectorAll('form'));
      
      return {
        inputs: inputs.map(input => ({
          type: input.type,
          name: input.name,
          id: input.id,
          placeholder: input.placeholder,
          value: input.value
        })),
        buttons: buttons.map(button => ({
          type: button.type,
          textContent: button.textContent,
          id: button.id,
          name: button.name
        })),
        forms: forms.map(form => ({
          action: form.action,
          method: form.method,
          id: form.id,
          name: form.name
        }))
      };
    });
    
    console.log('\n📋 Form Elements Found:');
    console.log('Inputs:', JSON.stringify(formElements.inputs, null, 2));
    console.log('Buttons:', JSON.stringify(formElements.buttons, null, 2));
    console.log('Forms:', JSON.stringify(formElements.forms, null, 2));
    
    // Check if this is a direct login page or if we need to navigate
    const hasLoginForm = formElements.inputs.some(input => 
      input.type === 'text' || input.type === 'email' || input.name === 'user' || input.name === 'username'
    );
    
    if (!hasLoginForm) {
      console.log('\n🔍 No login form found on initial page, looking for login links...');
      
      const links = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a')).map(link => ({
          href: link.href,
          text: link.textContent.trim()
        }));
      });
      
      console.log('Links found:', JSON.stringify(links, null, 2));
      
      // Look for login-related links
      const loginLink = links.find(link => 
        link.text.toLowerCase().includes('login') || 
        link.href.toLowerCase().includes('login') ||
        link.text.toLowerCase().includes('sign in')
      );
      
      if (loginLink) {
        console.log(`\n🔗 Found login link: ${loginLink.href}`);
        await page.goto(loginLink.href, { waitUntil: 'networkidle2' });
        
        // Re-analyze the page
        const newContent = await page.content();
        console.log('New page content:', newContent.substring(0, 1000));
      }
    }
    
    console.log('\n⏱️  Waiting 10 seconds for manual inspection...');
    await page.waitForTimeout(10000);
    
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  } finally {
    await browser.close();
  }
}

debugVicidial();
