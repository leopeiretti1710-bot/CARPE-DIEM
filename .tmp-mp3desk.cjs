const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack||e)));
  page.on('console', msg => { if (msg.type()==='error') errs.push(`[console] ${msg.text()}`); });
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'load', timeout: 45000 }).catch(()=>{});
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '.tmp-d1-collapsed.png', fullPage: true });

  const collapsed = await page.evaluate(() => {
    const openBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Abrir menú');
    const rect = openBtn ? openBtn.getBoundingClientRect() : null;
    const hasMp3Ring = Array.from(document.querySelectorAll('div')).some(d => { const r=d.getBoundingClientRect(); const s=getComputedStyle(d); return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none'; });
    return { openBtn: !!openBtn, rect: rect ? {x:+rect.x.toFixed(1),y:+rect.y.toFixed(1),w:+rect.width.toFixed(1),h:+rect.height.toFixed(1)} : null, hasMp3Ring };
  });
  console.log('COLLAPSED', JSON.stringify(collapsed));

  const openBtn = page.locator('button[aria-label="Abrir menú"]');
  if (await openBtn.count() > 0) {
    await openBtn.click({ force: true });
    await page.waitForTimeout(500);
    await page.screenshot({ path: '.tmp-d1-open.png', fullPage: true });
    const opened = await page.evaluate(() => {
      const bigRing = Array.from(document.querySelectorAll('div')).find(d => { const r=d.getBoundingClientRect(); return Math.abs(r.width-280)<15 && Math.abs(r.height-280)<15; });
      const bigRingRect = bigRing ? bigRing.getBoundingClientRect() : null;
      const mp3Ring = Array.from(document.querySelectorAll('div')).some(d => { const r=d.getBoundingClientRect(); const s=getComputedStyle(d); return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none'; });
      const itemLabels = Array.from(document.querySelectorAll('button')).map(b => (b.getAttribute('aria-label')||'')).filter(l => ['Tienda','Editar','Luz','Biblioteca','Calendario','Cuenta'].includes(l));
      const center = Array.from(document.querySelectorAll('button')).find(b => (b.textContent||'').includes('Cerrar') && b.getBoundingClientRect().width > 60 && b.getBoundingClientRect().width < 100);
      const centerRect = center ? center.getBoundingClientRect() : null;
      return { hasBigRing: !!bigRing, bigRingRect: bigRingRect?{w:+bigRingRect.width.toFixed(1),h:+bigRingRect.height.toFixed(1)}:null, mp3Ring, itemLabels, hasCenterClose: !!center, centerRect: centerRect?{w:+centerRect.width.toFixed(1),h:+centerRect.height.toFixed(1)}:null };
    });
    console.log('OPENED', JSON.stringify(opened));

    // click an item (Editar)
    const editar = page.locator('button[aria-label="Editar"]').first();
    if (await editar.count()) {
      await editar.click({ force: true });
      await page.waitForTimeout(400);
      await page.screenshot({ path: '.tmp-d1-edit.png', fullPage: true });
      const after = await page.evaluate(() => {
        const itemLabels = Array.from(document.querySelectorAll('button')).map(b => (b.getAttribute('aria-label')||'')).filter(Boolean);
        const hasBack = itemLabels.includes('Volver');
        const hasColor = itemLabels.includes('Colores');
        return { hasBack, hasColor, sample: itemLabels.slice(0,12) };
      });
      console.log('AFTER_EDIT', JSON.stringify(after));
    }
  } else {
    const btns = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map(b=>({label:b.getAttribute('aria-label'),text:(b.textContent||'').trim().slice(0,30)})));
    console.log('BTNS', JSON.stringify(btns));
  }

  const badErrs = errs.filter(e => !/favicon|supabase|webgl|gpu stall|ResizeObserver|Failed to load resource.*favicon|Download the React DevTools/i.test(e));
  console.log('ERRORS', JSON.stringify(badErrs.slice(0,6)));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
