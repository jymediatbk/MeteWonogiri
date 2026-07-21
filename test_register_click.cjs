const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
  await page.goto('http://localhost:3000/');
  
  await page.waitForSelector('button', { timeout: 5000 });
  
  // click registrasi pegawai
  await page.evaluate(() => {
     const btns = Array.from(document.querySelectorAll('button'));
     const regBtn = btns.find(b => b.innerText.includes('Registrasi'));
     if (regBtn) regBtn.click();
  });
  
  await new Promise(r => setTimeout(r, 2000));
  
  const rootHTML = await page.$eval('#root', el => el.innerHTML);
  console.log('HTML AFTER CLICK length:', rootHTML.length);
  
  await browser.close();
})();
