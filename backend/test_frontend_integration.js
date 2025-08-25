const puppeteer = require('puppeteer');
require('dotenv').config();

async function testFrontendIntegration() {
  let browser;
  let page;
  
  try {
    console.log('🌐 Testing Frontend Integration with Vicidial...');
    
    // Launch browser
    browser = await puppeteer.launch({
      headless: false, // Set to true for headless mode
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    page = await browser.newPage();
    
    // Go to login page
    console.log('📄 Navigating to login page...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    
    // Login
    console.log('🔐 Logging in...');
    await page.type('input[name="username"]', process.env.VICIDIAL_ADMIN_USER);
    await page.type('input[name="password"]', process.env.VICIDIAL_ADMIN_PASSWORD);
    
    // Select user type if available
    try {
      const userTypeSelect = await page.$('select[name="userType"]');
      if (userTypeSelect) {
        await page.select('select[name="userType"]', 'admin');
      }
    } catch (error) {
      console.log('No userType selector found');
    }
    
    // Submit login
    await page.click('button[type="submit"]');
    
    // Wait for navigation to dashboard
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 });
    
    console.log('✅ Login successful, now on:', page.url());
    
    // Navigate to campaigns page
    console.log('📋 Navigating to campaigns...');
    
    // Try to find campaigns navigation
    const navButtons = await page.$$('button');
    for (const button of navButtons) {
      const text = await page.evaluate(el => el.textContent, button);
      if (text && text.toLowerCase().includes('campaign')) {
        console.log('Found campaigns button:', text);
        await button.click();
        break;
      }
    }
    
    // Wait for campaigns page to load
    await page.waitForTimeout(3000);
    
    // Check if campaigns are displayed
    console.log('🔍 Checking for campaigns on the page...');
    
    // Look for campaign elements
    const campaignElements = await page.$$eval('*', elements => {
      return elements.filter(el => {
        const text = el.textContent;
        return text && (text.includes('2025-07-') || text.includes('campaign'));
      }).map(el => el.textContent.trim()).slice(0, 10);
    });
    
    console.log('Campaign elements found:', campaignElements);
    
    // Test API calls from frontend
    console.log('🔗 Testing API calls from frontend...');
    
    const campaignsData = await page.evaluate(async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          throw new Error('No token found');
        }
        
        const response = await fetch('/api/vicidial/campaigns', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        
        return await response.json();
      } catch (error) {
        return { error: error.message };
      }
    });
    
    console.log('Frontend API call result:', campaignsData);
    
    if (campaignsData.success && campaignsData.campaigns) {
      console.log(`✅ Frontend successfully retrieved ${campaignsData.campaigns.length} campaigns`);
      campaignsData.campaigns.forEach((campaign, index) => {
        if (index < 5) console.log(`  - ${campaign.id}: ${campaign.name}`);
      });
    } else {
      console.log('❌ Frontend API call failed:', campaignsData.error);
    }
    
    console.log('🎉 Frontend integration test completed!');
    
  } catch (error) {
    console.error('❌ Frontend integration test failed:', error);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

testFrontendIntegration();
