const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('BROWSER_LOG:', msg.text()));
  page.on('pageerror', error => console.log('BROWSER_ERROR:', error.message));
  await page.goto('http://localhost:3000');
  
  // Wait up to 10 seconds for Memuat Sesi to disappear
  await page.waitForFunction(() => !document.body.innerText.includes('Memuat Sesi...'), { timeout: 10000 }).catch(() => console.log('TIMEOUT_WAITING_FOR_AUTH'));
  
  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  console.log('ROOT_HTML_AFTER_LOAD:', rootHTML.substring(0, 500));
  await browser.close();
})();
