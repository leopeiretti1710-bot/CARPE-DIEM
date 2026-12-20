const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button')).map(b => ({label: b.getAttribute('aria-label'), text:(b.textContent||'').trim().slice(0,30), w:b.getBoundingClientRect().width, h:b.getBoundingClientRect().height, x:b.getBoundingClientRect().x, y:b.getBoundingClientRect().y}));
    return { btns: btns.slice(0,30), bodyW: window.innerWidth };
  });
  console.log(JSON.stringify(info));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
