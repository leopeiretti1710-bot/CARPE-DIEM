const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack||e)));
  page.on('console', msg => { if (msg.type()==='error') errs.push(`[console] ${msg.text()}`); });
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'load', timeout: 45000 }).catch(()=>{});
  await page.waitForTimeout(3000);
  const btns = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map(b=>({label:b.getAttribute('aria-label'),text:(b.textContent||'').trim().slice(0,30)})));
  console.log('BTNS', JSON.stringify(btns));
  console.log('ERRS', JSON.stringify(errs.slice(0,6)));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
