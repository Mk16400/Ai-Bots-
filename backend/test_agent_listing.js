const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
require('dotenv').config();

async function findAgentListingURL() {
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

    // Try different URLs that might show agent listing
    const agentUrls = [
      '/admin.php?ADD=0A',  // Users main page
      '/admin.php?ADD=1A',  // Show Users
      '/admin.php?ADD=2',   // Add User
      '/admin.php?ADD=14',  // Another users page
    ];

    for (const url of agentUrls) {
      console.log(`Testing agent listing page: ${url}`);
      const response = await client.get(url);
      
      if (response.status === 200) {
        console.log(`Successfully accessed ${url}`);
        
        // Save the HTML for analysis
        const filename = `debug_agents_${url.replace(/[^a-zA-Z0-9]/g, '_')}.html`;
        fs.writeFileSync(filename, response.data);
        console.log(`Agent listing HTML saved to ${filename}`);
        
        const $ = cheerio.load(response.data);
        
        // Look for agent data in tables
        console.log('Looking for agent data in tables...');
        
        // Find tables with agent data
        const tables = $('table');
        console.log(`Found ${tables.length} tables`);
        
        let agentFound = false;
        
        tables.each((tableIndex, table) => {
          const $table = $(table);
          const rows = $table.find('tr');
          
          rows.each((rowIndex, row) => {
            const $row = $(row);
            const cells = $row.find('td');
            
            if (cells.length >= 4) {
              const cell1 = $(cells[0]).text().trim();
              const cell2 = $(cells[1]).text().trim();
              const cell3 = $(cells[2]).text().trim();
              const cell4 = $(cells[3]).text().trim();
              
              // Look for agent patterns (4-digit numbers like 8001, 8002, etc.)
              if (cell1.match(/^[0-9]{4}$/) && cell2.length > 0) {
                console.log('Found agent row:', cell1, '|', cell2, '|', cell3, '|', cell4);
                agentFound = true;
              }
            }
          });
        });
        
        // Also check for '8001' or 'Agents' text
        const pageText = response.data;
        if (pageText.includes('8001') || pageText.includes('8002')) {
          console.log('Found agent IDs in page');
        }
        
        if (agentFound) {
          console.log(`Found agents in ${url}`);
          break;
        }
      } else {
        console.log(`Failed to access ${url}, status:`, response.status);
      }
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

findAgentListingURL();
