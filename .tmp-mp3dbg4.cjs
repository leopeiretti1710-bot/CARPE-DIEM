const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack||e)));
  page.on('console', msg => { if (msg.type()==='error') errs.push(`[console] ${msg.text()}`); });
  await page.goto('http://127.0.0.1:4324/', { waitUntil: 'networkidle', timeout: 45000 }).catch(()=>{});
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button')).map(b => ({label: b.getAttribute('aria-label'), text:(b.textContent||'').trim().slice(0,40), w:+b.getBoundingClientRect().width.toFixed(1), h:+b.getBoundingClientRect().height.toFixed(1), x:+b.getBoundingClientRect().x.toFixed(1), y:+b.getBoundingClientRect().y.toFixed(1)}));
    const hud = !!document.querySelector('[class*="pointer-events-none"][class*="absolute"]');
    return { btns: btns.slice(0,30), hud, url: location.href };
  });
  console.log(JSON.stringify(info));
  console.log('ERRS', JSON.stringify(errs.slice(0,6)));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
