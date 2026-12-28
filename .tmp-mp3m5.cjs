const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.stack||e)));
  page.on('console', msg => { if (msg.type()==='error') errs.push(`[console] ${msg.text()}`); });
  await page.goto('http://127.0.0.1:4325/', { waitUntil: 'networkidle', timeout: 45000 }).catch(()=>{});
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '.tmp-m5-collapsed.png', fullPage: true });

  const collapsed = await page.evaluate(() => {
    const menuTexts = Array.from(document.querySelectorAll('button,div,p,span')).map(e=> (e.textContent||'').trim()).filter(Boolean);
    const hasMenuPill = menuTexts.some(t => t === 'Menú' || t === 'Menu');
    const openBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Abrir menú');
    const rect = openBtn ? openBtn.getBoundingClientRect() : null;
    const bigRing = Array.from(document.querySelectorAll('div')).find(d => { const r=d.getBoundingClientRect(); return r.width>=240 && r.height>=240 && Math.abs(r.width-r.height)<10; });
    return { hasMenuPill, openBtn: !!openBtn, rect: rect ? {x:+rect.x.toFixed(1),y:+rect.y.toFixed(1),w:+rect.width.toFixed(1),h:+rect.height.toFixed(1)} : null, hasBigRing: !!bigRing, bodyW: document.body.clientWidth };
  });
  console.log('COLLAPSED', JSON.stringify(collapsed));

  const openBtn = page.locator('button[aria-label="Abrir menú"]');
  if (await openBtn.count() === 0) { 
    const btns = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map(b=>({label:b.getAttribute('aria-label'),text:(b.textContent||'').trim().slice(0,30), w:+b.getBoundingClientRect().width.toFixed(0), h:+b.getBoundingClientRect().height.toFixed(0)})));
    console.log('BTNS', JSON.stringify(btns));
    console.log('ERRS', JSON.stringify(errs.slice(0,6)));
    await browser.close(); return; 
  }
  await openBtn.click({ force: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: '.tmp-m5-open.png', fullPage: true });

  const opened = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
    const counter = labels.find(t => /·\s*\d+\/\d+/.test(t || ''));
    const name = labels.find(t => ['Tienda','Editar','Luz','Biblioteca','Calendario','Cuenta'].includes(t||''));
    const ring = Array.from(document.querySelectorAll('div')).find(d => {
      const r=d.getBoundingClientRect(); const s=getComputedStyle(d);
      return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none';
    });
    const ringRect = ring ? ring.getBoundingClientRect() : null;
    const bigRing = Array.from(document.querySelectorAll('div')).find(d => { const r=d.getBoundingClientRect(); return r.width>=240 && r.height>=240 && r.width<=320 && Math.abs(r.width-r.height)<10; });
    const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Cerrar' || b.getAttribute('aria-label') === 'Volver');
    const centerBtn = Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Seleccionar '));
    const centerRect = centerBtn ? centerBtn.getBoundingClientRect() : null;
    return { labels: labels.slice(0,15), counter, name, hasRing: !!ring, ringRect: ringRect?{x:+ringRect.x.toFixed(1),y:+ringRect.y.toFixed(1),w:+ringRect.width.toFixed(1),h:+ringRect.height.toFixed(1)}:null, hasBigRing: !!bigRing, closeBtn: closeBtn?.getAttribute('aria-label'), centerLabel: centerBtn?.getAttribute('aria-label'), centerRect: centerRect?{w:+centerRect.width.toFixed(1),h:+centerRect.height.toFixed(1)}:null };
  });
  console.log('OPENED', JSON.stringify(opened));

  // simulate drag by dispatching pointer events on ring
  const afterDrag = await page.evaluate(async () => {
    const ring = Array.from(document.querySelectorAll('div')).find(d => {
      const r=d.getBoundingClientRect(); const s=getComputedStyle(d);
      return Math.abs(r.width-148)<10 && Math.abs(r.height-148)<10 && s.touchAction === 'none';
    });
    if (!ring) return null;
    const r = ring.getBoundingClientRect();
    const cx = r.x + r.width/2;
    const cy = r.y + r.height/2;
    const rad = r.width/2 - 10;
    const fire = (type, angle) => {
      const x = cx + Math.cos(angle)*rad;
      const y = cy + Math.sin(angle)*rad;
      ring.dispatchEvent(new PointerEvent(type, { pointerId:1, pointerType:'mouse', isPrimary:true, clientX:x, clientY:y, button:0, buttons:1, bubbles:true, composed:true }));
    };
    const start = -Math.PI/2;
    fire('pointerdown', start);
    for (let i=1;i<=20;i++) fire('pointermove', start + (i/20) * (Math.PI * 1.2));
    fire('pointerup', start + (Math.PI * 1.2));
    await new Promise(res=>setTimeout(res, 150));
    const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
    const counter = labels.find(t => /·\s*\d+\/\d+/.test(t || ''));
    const name = labels.find(t => ['Tienda','Editar','Luz','Biblioteca','Calendario','Cuenta'].includes(t||''));
    const centerBtn = Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Seleccionar '));
    return { counter, name, centerLabel: centerBtn?.getAttribute('aria-label') };
  });
  console.log('AFTER_DRAG', JSON.stringify(afterDrag));
  await page.screenshot({ path: '.tmp-m5-drag.png', fullPage: true });

  // click center to activate selected item
  const before = await page.evaluate(() => Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).find(t=>t && /·\s*\d+\/\d+/.test(t)));
  const center = page.locator('button[aria-label^="Seleccionar "]').first();
  if (await center.count()) {
    await center.click({ force: true });
    await page.waitForTimeout(500);
    await page.screenshot({ path: '.tmp-m5-center.png', fullPage: true });
    const afterClick = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
      const counter = labels.find(t => /·\s*\d+\/\d+/.test(t || ''));
      const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
      return { before, counter, backLabel: back?.getAttribute('aria-label'), labels: labels.slice(0,10) };
    });
    console.log('AFTER_CENTER', JSON.stringify(afterClick));

    const back = page.locator('button[aria-label="Volver"], button[aria-label="Cerrar"]').first();
    if (await back.count()) {
      await back.click({ force:true });
      await page.waitForTimeout(350);
      const afterBack = await page.evaluate(() => {
        const back = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Volver' || b.getAttribute('aria-label') === 'Cerrar');
        const labels = Array.from(document.querySelectorAll('p')).map(p=>p.textContent?.trim()).filter(Boolean);
        return { backLabel: back?.getAttribute('aria-label') || null, counter: labels.find(t=>/·\s*\d+\/\d+/.test(t||'')) || null };
      });
      console.log('AFTER_BACK', JSON.stringify(afterBack));
    }
  }

  const badErrs = errs.filter(e => !/favicon|supabase|webgl|gpu stall|ResizeObserver|Failed to load resource.*favicon|Download the React DevTools/i.test(e));
  console.log('ERRORS', JSON.stringify(badErrs.slice(0,8)));
  await browser.close();
})().catch(e=>{ console.error(e.message); process.exit(1); });
