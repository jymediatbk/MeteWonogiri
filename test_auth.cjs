const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('BROWSER_LOG:', msg.text()));
  page.on('pageerror', error => console.log('BROWSER_ERROR:', error.message));
  
  await page.goto('http://localhost:3000');
  
  // Set localStorage to simulate login
  await page.evaluate(() => {
    const dummyUser = { id: "test_user_id", username: "testuser", email: "test@example.com", namaLengkap: "Test User", divisi: "TI", jabatan: "Kepala Subbagian", _deleted: false, pangkatGolongan: "III/a" };
    localStorage.setItem("mete_wonogiri_users", JSON.stringify([dummyUser]));
    localStorage.setItem("current_user_id", "test_user_id");
  });
  
  // Reload page to trigger auth state
  await page.reload();
  
  await new Promise(r => setTimeout(r, 2000));
  
  // Wait up to 10 seconds for Memuat Sesi to disappear
  await page.waitForFunction(() => !document.body.innerText.includes('Memuat Sesi...'), { timeout: 10000 }).catch(() => console.log('TIMEOUT_WAITING_FOR_AUTH'));
  
  // click "Dashboard Divisi"
  try {
     await page.evaluate(() => {
         const buttons = Array.from(document.querySelectorAll('button'));
         const dbBtn = buttons.find(b => b.innerText.includes('Dashboard Divisi'));
         if (dbBtn) dbBtn.click();
     });
     await new Promise(r => setTimeout(r, 1000));
  } catch (e) {}

  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  if (rootHTML.length < 500) {
      console.log('ROOT_HTML_SHORT:', rootHTML);
  } else {
      console.log('ROOT_IS_LOADED');
  }
  await browser.close();
})();
