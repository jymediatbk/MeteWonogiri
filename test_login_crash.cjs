const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
  await page.goto('http://localhost:3000/');
  
  // Wait for login page
  await page.waitForSelector('form input[type="text"]', { timeout: 5000 });
  
  // Type username and password
  await page.type('form input[type="text"]', 'superadmin');
  await page.type('form input[type="password"]', '4sekawan');
  
  // Click submit
  await page.click('form button[type="submit"]');
  
  // Wait a bit to see if it crashes
  await new Promise(r => setTimeout(r, 5000));
  
  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  console.log('HTML AFTER SUBMIT length:', rootHTML.length);
  await page.screenshot({ path: 'screenshot_after_login.png' });
  
  await browser.close();
})();
