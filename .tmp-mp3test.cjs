const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', msg => { if (msg.type()==='error' || msg.type()==='warning') errs.push(`[${msg.type()}] ${msg.text()}`); });
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '.tmp-mobile-collapsed.png', fullPage: true });

  // collapsed state checks
  const collapsed = await page.evaluate(() => {
    const menuTexts = Array.from(document.querySelectorAll('button,div,p,span')).map(e=> (e.textContent||'').trim()).filter(Boolean);
    const hasMenuPill = menuTexts.some(t => t === 'Menú' || t === 'Menu');
    const openBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Abrir menú');
    const rect = openBtn ? openBtn.getBoundingClientRect() : null;
    const bigRing = Array.from(document.querySelectorAll('div')).find(d => { const r=d.getBoundingClientRect(); return Math.abs(r.width-280)<10 && Math.abs(r.height-280)<10; });
    return { hasMenuPill, openBtn: !!openBtn, rect: rect ? {x:rect.x,y:rect.y,w:rect.width,h:rect.height} : null, hasBigRing: !!bigRing, bodyW: document.body.clientWidth };
  });
  console.log('COLLAPSED', JSON.stringify(collapsed));

  // open it
  const openBtn = page.locator('button[aria-label="Abrir menú"]');
  await openBtn.click({ force: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: '.tmp-mobile-open.png', fullPage: true });

  const opened = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
    const hasNameCounter = labels.find(t => /\d+\/\d+/.test(t || ''));
    const hasName = labels.find(t => t === 'Tienda' || t === 'Editar');
    const ring = Array.from(document.querySelectorAll('div')).find(d => {
      const r=d.getBoundingClientRect(); const s=getComputedStyle(d);
      return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none';
    });
    const ringRect = ring ? ring.getBoundingClientRect() : null;
    const bigRing = Array.from(document.querySelectorAll('div')).find(d => { const r=d.getBoundingClientRect(); return Math.abs(r.width-280)<10 && Math.abs(r.height-280)<10; });
    const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Cerrar' || b.getAttribute('aria-label') === 'Volver');
    const centerBtn = Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Seleccionar '));
    const centerRect = centerBtn ? centerBtn.getBoundingClientRect() : null;
    return { labels: labels.slice(0,20), hasNameCounter, hasName, hasRing: !!ring, ringRect: ringRect?{x:ringRect.x,y:ringRect.y,w:ringRect.width,h:ringRect.height}:null, hasBigRing: !!bigRing, closeBtn: closeBtn?.getAttribute('aria-label'), centerLabel: centerBtn?.getAttribute('aria-label'), centerRect: centerRect?{w:centerRect.width,h:centerRect.height}:null };
  });
  console.log('OPENED', JSON.stringify(opened));

  // simulate drag around ring to change item
  const ringBox = await page.evaluate(() => {
    const ring = Array.from(document.querySelectorAll('div')).find(d => {
      const r=d.getBoundingClientRect(); const s=getComputedStyle(d);
      return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none';
    });
    if (!ring) return null;
    const r = ring.getBoundingClientRect();
    return { x:r.x, y:r.y, w:r.width, h:r.height, cx:r.x+r.width/2, cy:r.y+r.height/2 };
  });
  let afterDrag = null;
  if (ringBox) {
    // drag clockwise around the ring (scrub)
    const r = ringBox.w/2 - 10;
    await page.mouse.move(ringBox.cx, ringBox.cy - r);
    await page.mouse.down();
    // move in a circle clockwise
    for (let i=0;i<=12;i++){
      const a = (-Math.PI/2) + (i/12) * (Math.PI * 0.9);
      await page.mouse.move(ringBox.cx + Math.cos(a)*r, ringBox.cy + Math.sin(a)*r);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    await page.waitForTimeout(300);
    await page.screenshot({ path: '.tmp-mobile-drag.png', fullPage: true });
    afterDrag = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
      const counter = labels.find(t => /\d+\/\d+/.test(t || ''));
      const name = labels.find(t => ['Tienda','Editar','Luz','Biblioteca','Calendario','Cuenta'].includes(t||''));
      const centerBtn = Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Seleccionar '));
      return { counter, name, centerLabel: centerBtn?.getAttribute('aria-label') };
    });
  }
  console.log('AFTER_DRAG', JSON.stringify(afterDrag));

  // tap center to activate selected item (should open that submenu/mode)
  const center = page.locator('button[aria-label^="Seleccionar "]').first();
  if (await center.count()) {
    await center.click({ force: true });
    await page.waitForTimeout(400);
    await page.screenshot({ path: '.tmp-mobile-center.png', fullPage: true });
    const afterClick = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
      const counter = labels.find(t => /\d+\/\d+/.test(t || ''));
      const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
      return { counter, titleish: labels.slice(0,10), backLabel: back?.getAttribute('aria-label') };
    });
    console.log('AFTER_CENTER', JSON.stringify(afterClick));

    // press back
    const back = page.locator('button[aria-label="Volver"], button[aria-label="Cerrar"]').first();
    if (await back.count()) {
      await back.click({ force:true });
      await page.waitForTimeout(300);
      const afterBack = await page.evaluate(() => {
        const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
        const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
        return { backLabel: back?.getAttribute('aria-label') || null, counter: labels.find(t=>/\d+\/\d+/.test(t||'')) || null };
      });
      console.log('AFTER_BACK', JSON.stringify(afterBack));
    }
  }

  const badErrs = errs.filter(e => !/favicon|supabase|webgl|gpu stall|three|ResizeObserver|Failed to load resource.*favicon/i.test(e));
  console.log('ERRORS', JSON.stringify(badErrs.slice(0,12)));

  await browser.close();
})().catch(e=>{ console.error(e); process.exit(1); });
