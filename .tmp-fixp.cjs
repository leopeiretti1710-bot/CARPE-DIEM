const fs=require('fs');
let s=fs.readFileSync('src/lib/perspective.ts','utf8');
// remove my appended block
const marker = "\n\ntype DetectOptions = {";
const idx = s.indexOf(marker);
if(idx>0) {
  // keep only first part
  const first = s.slice(0, idx);
  const addition = `

type DetectOptions = {
  targetAspect?: number;
  downscale?: number;
};

/**
 * Best-effort book/page quadrilateral detection from a canvas/image source.
 * Runs on a downscaled grayscale buffer (Sobel + threshold + contour-ish scan).
 * Returns a quad in source-pixel coordinates, or null when confidence is low.
 */
export function detectBookQuad(source: CanvasImageSource, options: DetectOptions = {}): { quad: Quad; score: number } | null {
  const sw = (source as any).naturalWidth ?? (source as any).videoWidth ?? (source as any).width ?? 0;
  const sh = (source as any).naturalHeight ?? (source as any).videoHeight ?? (source as any).height ?? 0;
  if (!sw || !sh) return null;

  const maxDim = options.downscale ?? 320;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(80, Math.round(sw * scale));
  const h = Math.max(80, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source as any, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;

  // grayscale
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (img[p] * 0.299 + img[p + 1] * 0.587 + img[p + 2] * 0.114) | 0;
  }
  // cheap box blur
  const blurArr = new Uint8ClampedArray(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let sum = 0;
      for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) sum += gray[(y + yy) * w + (x + xx)];
      blurArr[y * w + x] = (sum / 9) | 0;
    }
  }
  // Sobel magnitude
  const mag = new Uint16Array(w * h);
  let maxMag = 1;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -blurArr[i - w - 1] - 2 * blurArr[i - 1] - blurArr[i + w - 1] +
        blurArr[i - w + 1] + 2 * blurArr[i + 1] + blurArr[i + w + 1];
      const gy =
        -blurArr[i - w - 1] - 2 * blurArr[i - w] - blurArr[i - w + 1] +
        blurArr[i + w - 1] + 2 * blurArr[i + w] + blurArr[i + w + 1];
      const m = Math.abs(gx) + Math.abs(gy);
      mag[i] = m;
      if (m > maxMag) maxMag = m;
    }
  }
  const threshold = maxMag * 0.22;
  const edgeArr = new Uint8Array(w * h);
  for (let i = 0; i < mag.length; i++) edgeArr[i] = mag[i] > threshold ? 1 : 0;

  // find bbox of strongest edge region near center (ignore outer 6% border noise)
  const mX = Math.floor(w * 0.06), mY = Math.floor(h * 0.06);
  let minX = w, minY = h, maxX = 0, maxY = 0, edgeCount = 0;
  for (let y = mY; y < h - mY; y++) {
    for (let x = mX; x < w - mX; x++) {
      if (!edgeArr[y * w + x]) continue;
      edgeCount++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const area = w * h;
  if (edgeCount < area * 0.01 || maxX - minX < w * 0.25 || maxY - minY < h * 0.2) return null;

  const clampV = (n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
  // Refine by scanning inward to dense edge rows/cols around bbox.
  const colDensity = (x: number) => {
    let c = 0; const x0 = clampV(x, 0, w - 1);
    for (let y = minY; y <= maxY; y++) c += edgeArr[y * w + x0];
    return c / Math.max(1, maxY - minY + 1);
  };
  const rowDensity = (y: number) => {
    let c = 0; const y0 = clampV(y, 0, h - 1);
    for (let x = minX; x <= maxX; x++) c += edgeArr[y0 * w + x];
    return c / Math.max(1, maxX - minX + 1);
  };
  const shrinkX = () => {
    while (minX < maxX - 20 && colDensity(minX) < 0.015) minX++;
    while (maxX > minX + 20 && colDensity(maxX) < 0.015) maxX--;
  };
  const shrinkY = () => {
    while (minY < maxY - 20 && rowDensity(minY) < 0.015) minY++;
    while (maxY > minY + 20 && rowDensity(maxY) < 0.015) maxY--;
  };
  shrinkX(); shrinkY(); shrinkX(); shrinkY();

  // small padding
  const pad = Math.round(Math.min(w, h) * 0.015);
  minX = clampV(minX - pad, 0, w - 1);
  minY = clampV(minY - pad, 0, h - 1);
  maxX = clampV(maxX + pad, 0, w - 1);
  maxY = clampV(maxY + pad, 0, h - 1);

  const bw = maxX - minX;
  const bh = maxY - minY;
  if (bw < w * 0.2 || bh < h * 0.2) return null;

  // aspect confidence
  const detectedRatio = bw / Math.max(1, bh);
  const target = options.targetAspect ?? detectedRatio;
  const aspectScore = 1 - Math.min(1, Math.abs(Math.log(detectedRatio / target)) / 1.2);
  const areaScore = Math.min(1, (bw * bh) / (area * 0.85));
  const fillScore = Math.min(1, edgeCount / (area * 0.12));
  const score = aspectScore * 0.45 + areaScore * 0.35 + fillScore * 0.2;
  if (score < 0.28) return null;

  const inv = 1 / scale;
  const quad: Quad = [
    { x: minX * inv, y: minY * inv },
    { x: maxX * inv, y: minY * inv },
    { x: maxX * inv, y: maxY * inv },
    { x: minX * inv, y: maxY * inv },
  ];
  for (const p of quad) { p.x = clampV(p.x, 0, sw); p.y = clampV(p.y, 0, sh); }
  return { quad, score };
}

export function quadSimilarity(a: Quad, b: Quad): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) sum += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
  return sum / 4;
}
`;
  fs.writeFileSync('src/lib/perspective.ts', first + addition);
  console.log('fixed');
} else {
  console.log('no marker');
}
