const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
require('dotenv').config();

async function debugVicidialHTML() {
  try {
    console.log('🔍 Debugging Vicidial HTML structure...');
    
    // Login first
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      username: process.env.VICIDIAL_ADMIN_USER,
      password: process.env.VICIDIAL_ADMIN_PASSWORD,
      userType: 'admin'
    });
    
    const token = loginResponse.data.token;
    console.log('✅ Login successful');
    
    // Get session data
    const sessionResponse = await axios.get('http://localhost:5000/api/vicidial/session-info', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log('Session info:', sessionResponse.data);
    
    // Manually access the Vicidial service
    const vicidialService = require('./services/vicidialService');
    const sessionInfo = sessionResponse.data.sessionInfo;
    
    // Create HTTP client for direct access
    const auth = Buffer.from(`${process.env.VICIDIAL_ADMIN_USER}:${process.env.VICIDIAL_ADMIN_PASSWORD}`).toString('base64');
    const client = axios.create({
      baseURL: process.env.VICIDIAL_ADMIN_URL,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Alphonic-Bots/1.0'
      },
      timeout: 10000,
      validateStatus: (status) => status < 500
    });
    
    // Test different campaign URLs
    const campaignUrls = [
      '/admin.php?ADD=34',
      '/admin.php?ADD=999999',
      '/admin.php?ADD=31',
      '/admin.php'
    ];
    
    for (const url of campaignUrls) {
      console.log(`\n📋 Testing campaigns URL: ${url}`);
      try {
        const response = await client.get(url);
        console.log(`Status: ${response.status}`);
        
        if (response.status === 200) {
          // Save HTML to file for analysis
          const filename = `debug_campaigns_${url.replace(/[^\w]/g, '_')}.html`;
          fs.writeFileSync(filename, response.data);
          console.log(`✅ HTML saved to: ${filename}`);
          
          // Parse and analyze
          const $ = cheerio.load(response.data);
          
          // Look for tables
          const tables = $('table');
          console.log(`Found ${tables.length} tables`);
          
          // Look for campaign-related text
          const campaignText = response.data.match(/campaign/gi);
          console.log(`Found ${campaignText ? campaignText.length : 0} instances of 'campaign'`);
          
          // Look for specific campaign IDs
          const campaignIds = response.data.match(/00[0-9]/g);
          console.log(`Found campaign IDs: ${campaignIds ? campaignIds.join(', ') : 'none'}`);
          
          // Look for table rows with 3+ columns
          let rowCount = 0;
          $('table tr').each((i, row) => {
            const cells = $(row).find('td');
            if (cells.length >= 3) {
              rowCount++;
              if (rowCount <= 5) {
                const cell1 = $(cells[0]).text().trim();
                const cell2 = $(cells[1]).text().trim();
                const cell3 = $(cells[2]).text().trim();
                console.log(`  Row ${rowCount}: ${cell1} | ${cell2} | ${cell3}`);
              }
            }
          });
          console.log(`Total rows with 3+ columns: ${rowCount}`);
        }
      } catch (error) {
        console.error(`❌ Error accessing ${url}:`, error.message);
      }
    }
    
    // Test agent URLs
    const agentUrls = [
      '/admin.php?ADD=14',
      '/admin.php?ADD=2',
      '/admin.php?ADD=24'
    ];
    
    for (const url of agentUrls) {
      console.log(`\n👥 Testing agents URL: ${url}`);
      try {
        const response = await client.get(url);
        console.log(`Status: ${response.status}`);
        
        if (response.status === 200) {
          // Save HTML to file for analysis
          const filename = `debug_agents_${url.replace(/[^\w]/g, '_')}.html`;
          fs.writeFileSync(filename, response.data);
          console.log(`✅ HTML saved to: ${filename}`);
          
          // Parse and analyze
          const $ = cheerio.load(response.data);
          
          // Look for agent-related text
          const agentText = response.data.match(/agent/gi);
          console.log(`Found ${agentText ? agentText.length : 0} instances of 'agent'`);
          
          // Look for specific agent IDs
          const agentIds = response.data.match(/80[0-9]{2}/g);
          console.log(`Found agent IDs: ${agentIds ? agentIds.join(', ') : 'none'}`);
          
          // Look for table rows with 4+ columns
          let rowCount = 0;
          $('table tr').each((i, row) => {
            const cells = $(row).find('td');
            if (cells.length >= 4) {
              rowCount++;
              if (rowCount <= 10) {
                const cell1 = $(cells[0]).text().trim();
                const cell2 = $(cells[1]).text().trim();
                const cell3 = $(cells[2]).text().trim();
                const cell4 = $(cells[3]).text().trim();
                console.log(`  Row ${rowCount}: ${cell1} | ${cell2} | ${cell3} | ${cell4}`);
              }
            }
          });
          console.log(`Total rows with 4+ columns: ${rowCount}`);
        }
      } catch (error) {
        console.error(`❌ Error accessing ${url}:`, error.message);
      }
    }
    
    console.log('\n🎉 Debug analysis completed!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  }
}

debugVicidialHTML();
