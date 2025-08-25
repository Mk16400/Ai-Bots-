const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
require('dotenv').config();

async function findCampaignListingURL() {
  try {
    const auth = Buffer.from(process.env.VICIDIAL_ADMIN_USER + ':' + process.env.VICIDIAL_ADMIN_PASSWORD).toString('base64');
    const client = axios.create({
      baseURL: process.env.VICIDIAL_ADMIN_URL,
      headers: {
        'Authorization': 'Basic ' + auth,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Alphonic-Bots/1.0'
      },
      timeout: 10000,
      validateStatus: (status) => status < 500
    });

    // Try the main campaigns page - usually ADD=10 shows campaign listing
    console.log('Testing campaign listing page...');
    const response = await client.get('/admin.php?ADD=10');
    
    if (response.status === 200) {
      console.log('Successfully accessed campaign listing page');
      
      // Save the HTML for analysis
      fs.writeFileSync('debug_campaigns_listing.html', response.data);
      console.log('Campaign listing HTML saved to debug_campaigns_listing.html');
      
      const $ = cheerio.load(response.data);
      
      // Look for campaign data in tables
      console.log('Looking for campaign data in tables...');
      
      // Find tables with campaign data
      const tables = $('table');
      console.log(`Found ${tables.length} tables`);
      
      tables.each((tableIndex, table) => {
        const $table = $(table);
        const rows = $table.find('tr');
        
        rows.each((rowIndex, row) => {
          const $row = $(row);
          const cells = $row.find('td');
          
          if (cells.length >= 3) {
            const cell1 = $(cells[0]).text().trim();
            const cell2 = $(cells[1]).text().trim();
            const cell3 = $(cells[2]).text().trim();
            
            // Look for campaign patterns
            if (cell1.match(/^[0-9]{3}$/) && cell2.length > 0) {
              console.log('Found campaign row:', cell1, '|', cell2, '|', cell3);
            }
          }
        });
      });
      
      // Also check for 'Bots FE' or 'VERIFICATION' text
      const pageText = response.data;
      if (pageText.includes('Bots FE') || pageText.includes('VERIFICATION')) {
        console.log('Found campaign names in page');
      }
      
      // Look for specific campaign patterns
      const campaignMatches = pageText.match(/\b(001|002)\b.*?(Bots|VERIFICATION)/g);
      if (campaignMatches) {
        console.log('Found campaign patterns:', campaignMatches);
      }
      
    } else {
      console.log('Failed to access campaign listing page, status:', response.status);
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

findCampaignListingURL();
