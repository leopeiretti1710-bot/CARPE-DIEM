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
  await page.locator('button[aria-label="Abrir menú"]').click({ force: true });
  await page.waitForTimeout(500);

  // drag to change item
  await page.evaluate(async () => {
    const ring = Array.from(document.querySelectorAll('div')).find(d => {
      const r=d.getBoundingClientRect(); const s=getComputedStyle(d);
      return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none';
    });
    if (!ring) return null;
    const r = ring.getBoundingClientRect();
    const cx = r.x + r.width/2, cy = r.y + r.height/2, rad = r.width/2 - 10;
    const fire = (type, angle) => {
      const x = cx + Math.cos(angle)*rad; const y = cy + Math.sin(angle)*rad;
      ring.dispatchEvent(new PointerEvent(type, { pointerId:1, pointerType:'mouse', isPrimary:true, clientX:x, clientY:y, button:0, buttons:1, bubbles:true, composed:true }));
    };
    const start = -Math.PI/2;
    fire('pointerdown', start);
    for (let i=1;i<=20;i++) fire('pointermove', start + (i/20) * (Math.PI * 1.2));
    fire('pointerup', start + (Math.PI * 1.2));
    await new Promise(res=>setTimeout(res, 150));
  });
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
    return { counter: labels.find(t => /·\s*\d+\/\d+/.test(t||'')), center: Array.from(document.querySelectorAll('button')).find(b=>(b.getAttribute('aria-label')||'').startsWith('Seleccionar '))?.getAttribute('aria-label') };
  });
  console.log('BEFORE_CENTER', JSON.stringify(before));

  await page.locator('button[aria-label^="Seleccionar "]').first().click({ force: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: '.tmp-m6-center2.png', fullPage: true });
  const afterClick = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
    const counter = labels.find(t => /·\s*\d+\/\d+/.test(t || ''));
    const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
    return { counter, backLabel: back?.getAttribute('aria-label'), labels: labels.slice(0,10) };
  });
  console.log('AFTER_CENTER', JSON.stringify(afterClick));

  const back = page.locator('button[aria-label="Volver"], button[aria-label="Cerrar"]').first();
  if (await back.count()) {
    await back.click({ force:true });
    await page.waitForTimeout(350);
    await page.screenshot({ path: '.tmp-m6-back.png', fullPage: true });
    const afterBack = await page.evaluate(() => {
      const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
      const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
      return { backLabel: back?.getAttribute('aria-label') || null, counter: labels.find(t=>/·\s*\d+\/\d+/.test(t||'')) || null };
    });
    console.log('AFTER_BACK', JSON.stringify(afterBack));
  }

  const badErrs = errs.filter(e => !/favicon|supabase|webgl|gpu stall|ResizeObserver|Failed to load resource.*favicon|Download the React DevTools/i.test(e));
  console.log('ERRORS', JSON.stringify(badErrs.slice(0,6)));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
