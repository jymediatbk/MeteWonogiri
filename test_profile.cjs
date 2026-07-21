const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('BROWSER_LOG:', msg.text()));

  await page.goto('http://localhost:3000');
  
  await new Promise(r => setTimeout(r, 2000));
  
  // Login as superadmin
  await page.type('input[placeholder="Masukkan sandi..."]', '4sekawan');
  await page.type('input[type="text"]', 'superadmin'); // if there is a username field
  
  await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      if(inputs[0]) inputs[0].value = 'superadmin';
      if(inputs[1]) inputs[1].value = '4sekawan';
      
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Masuk'));
      if(btn) btn.click();
  });
  
  await new Promise(r => setTimeout(r, 3000));
  
  const html = await page.$eval('#root', el => el.innerHTML);
  if(html.includes('Sesi tidak valid') || html.includes('Gagal masuk')) {
      console.log("LOGIN FAILED");
  } else {
      console.log("LOGIN SUCCESS");
  }
  
  await browser.close();
})();
