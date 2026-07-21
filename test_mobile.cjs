const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
  await page.goto('http://localhost:3000/');
  
  // Register a user
  await page.evaluate(async () => {
    const res = await fetch("/api/auth/register-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        namaLengkap: "Test Mobile",
        username: "mobileuser",
        password: "password123",
        email: "mobile@example.com",
        jabatan: "Staf Pelaksana",
        divisi: "TI"
      })
    });
    console.log("Register response:", res.status);
  });
  
  // Wait for login page
  await page.waitForSelector('form input[type="text"]', { timeout: 5000 });
  
  // Type username and password
  await page.type('form input[type="text"]', 'mobileuser');
  await page.type('form input[type="password"]', 'password123');
  
  // Click submit
  await page.click('form button[type="submit"]');
  
  // Wait a bit to see if it crashes
  await new Promise(r => setTimeout(r, 5000));
  
  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  console.log('HTML AFTER SUBMIT length:', rootHTML.length);
  
  await browser.close();
})();
