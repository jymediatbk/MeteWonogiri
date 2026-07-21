const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
  await page.goto('http://localhost:3000/');
  
  // Set localStorage to simulate login for a regular user
  await page.evaluate(() => {
    const dummyUser = { id: "regular_user_id", username: "regular", email: "regular@example.com", namaLengkap: "Regular User", divisi: "TI", jabatan: "Staf Pelaksana", _deleted: false, pangkatGolongan: "III/a" };
    localStorage.setItem("mete_wonogiri_users", JSON.stringify([dummyUser]));
    localStorage.setItem("current_user_id", "regular_user_id");
  });
  
  await page.reload();
  
  // Wait up to 10 seconds for Memuat Sesi to disappear
  await page.waitForFunction(() => !document.body.innerText.includes('Memuat Sesi...'), { timeout: 10000 }).catch(() => console.log('TIMEOUT_WAITING_FOR_AUTH'));
  
  await new Promise(r => setTimeout(r, 5000));
  
  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  console.log('HTML AFTER RELOAD length:', rootHTML.length);
  await page.screenshot({ path: 'screenshot_regular_login.png' });
  
  await browser.close();
})();
