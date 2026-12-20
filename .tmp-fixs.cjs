const fs=require('fs');
let s=fs.readFileSync('src/components/library/BookFaceScanner.tsx','utf8');
s=s.replace(
`    const base = Math.max(img.naturalWidth, img.naturalHeight);
    const targetWidth = ratio >= 1 ? 1400 : Math.max(480, Math.round(1400 * ratio));
    const targetHeight = ratio >= 1 ? Math.max(480, Math.round(1400 / ratio)) : 1400;
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(targetWidth, targetHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(targetWidth * scale);
    canvas.height = Math.round(targetHeight * scale);
    warpPerspective(img, quad, canvas);
    void base;
    return await canvasToBlob(canvas);`,
`    const targetWidth = ratio >= 1 ? 1400 : Math.max(480, Math.round(1400 * ratio));
    const targetHeight = ratio >= 1 ? Math.max(480, Math.round(1400 / ratio)) : 1400;
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(targetWidth, targetHeight));
    const outW = Math.round(targetWidth * scale);
    const outH = Math.round(targetHeight * scale);
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = img.naturalWidth;
    srcCanvas.height = img.naturalHeight;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) throw new Error('No se pudo preparar la imagen.');
    sctx.drawImage(img, 0, 0);
    const canvas = warpPerspective(srcCanvas, quad, outW, outH);
    return await canvasToBlob(canvas);`);
s=s.replace(`function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
`,'');
fs.writeFileSync('src/components/library/BookFaceScanner.tsx',s); console.log('ok');
