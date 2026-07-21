const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
  await page.goto('http://localhost:3000/');
  
  // Wait for login page
  await page.waitForSelector('form input[type="text"]', { timeout: 5000 });
  
  // Create a regular user in the DB via API
  await page.evaluate(async () => {
      // Assuming there's a registration or we just use superadmin
  });
  
  await browser.close();
})();
