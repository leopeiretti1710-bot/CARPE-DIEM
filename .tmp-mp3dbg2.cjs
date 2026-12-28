const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack||e)));
  page.on('console', msg => { if (msg.type()==='error') errs.push(`[console] ${msg.text()}`); });
  page.on('requestfailed', req => errs.push(`[req] ${req.url()} :: ${req.failure()?.errorText}`));
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'networkidle', timeout: 30000 }).catch(()=>{});
  await page.waitForTimeout(2000);
  console.log(errs.slice(0,20).join('\n---\n'));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
