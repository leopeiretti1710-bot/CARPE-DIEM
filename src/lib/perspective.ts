export type Point = { x: number; y: number };

export type Quad = [Point, Point, Point, Point];

/**
 * Solves A * x = b for an 8x8 system using Gaussian elimination with partial pivoting.
 * Returns the solution vector x (length 8), or null if the system is singular.
 */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  // Augmented matrix [A|b]
  const m: number[][] = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting: find row with largest absolute value in current column
    let pivotRow = col;
    let maxVal = Math.abs(m[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(m[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-12) {
      return null;
    }
    if (pivotRow !== col) {
      const tmp = m[col];
      m[col] = m[pivotRow];
      m[pivotRow] = tmp;
    }

    const pivot = m[col][col];
    // Eliminate below
    for (let row = col + 1; row < n; row++) {
      const factor = m[row][col] / pivot;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) {
        m[row][k] -= factor * m[col][k];
      }
    }
  }

  // Back substitution
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = m[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= m[i][j] * x[j];
    }
    const diag = m[i][i];
    if (Math.abs(diag) < 1e-12) {
      return null;
    }
    x[i] = sum / diag;
  }
  return x;
}

/**
 * Computes a 3x3 homography matrix H (row-major, 9 elements) that maps
 * srcQuad -> dstQuad. Both quads are in TL, TR, BR, BL order.
 * The matrix is returned as [h11,h12,h13,h21,h22,h23,h31,h32,h33] with h33 = 1.
 */
function computeHomography(src: Quad, dst: Quad): number[] | null {
  // Build 8x8 system for mapping (x,y) -> (u,v):
  // u = (h1*x + h2*y + h3) / (h7*x + h8*y + 1)
  // v = (h4*x + h5*y + h6) / (h7*x + h8*y + 1)
  // =>
  // h1*x + h2*y + h3            - h7*u*x - h8*u*y = u
  //            h4*x + h5*y + h6 - h7*v*x - h8*v*y = v
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const x = src[i].x;
    const y = src[i].y;
    const u = dst[i].x;
    const v = dst[i].y;

    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);

    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solve8x8(A, b);
  if (!h) return null;
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

/**
 * Inverts a 3x3 matrix given as a 9-element row-major array.
 * Returns null if the matrix is singular.
 */
function invert3x3(m: number[]): number[] | null {
  const a = m[0];
  const b = m[1];
  const c = m[2];
  const d = m[3];
  const e = m[4];
  const f = m[5];
  const g = m[6];
  const h = m[7];
  const i = m[8];

  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const H = -(a * f - c * d);
  const I = a * e - b * d;

  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) {
    return null;
  }
  const invDet = 1 / det;
  return [
    A * invDet,
    D * invDet,
    G * invDet,
    B * invDet,
    E * invDet,
    H * invDet,
    C * invDet,
    F * invDet,
    I * invDet,
  ];
}

/**
 * Applies a 3x3 homography matrix (row-major, 9 elements) to a point.
 * Returns the transformed point in Cartesian coordinates.
 */
function applyHomography(H: number[], x: number, y: number): Point {
  const w = H[6] * x + H[7] * y + H[8];
  if (Math.abs(w) < 1e-12) {
    return { x: Number.NaN, y: Number.NaN };
  }
  return {
    x: (H[0] * x + H[1] * y + H[2]) / w,
    y: (H[3] * x + H[4] * y + H[5]) / w,
  };
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * Samples a source ImageData at floating-point coordinates using bilinear interpolation.
 * Pixels outside the source bounds are treated as transparent black (0,0,0,0).
 */
function sampleBilinear(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number
): [number, number, number, number] {
  // Treat coordinates as pixel-center based in a continuous space.
  // A pixel at integer (ix, iy) covers [ix, ix+1) x [iy, iy+1).
  if (x < 0 || y < 0 || x > width - 1 || y > height - 1) {
    // Allow a small edge case: if within the valid span, proceed; else transparent.
    // We'll still compute but clamp neighbors; out-of-bounds neighbors contribute 0.
  }

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const tx = x - x0;
  const ty = y - y0;

  const read = (px: number, py: number): [number, number, number, number] => {
    if (px < 0 || py < 0 || px >= width || py >= height) {
      return [0, 0, 0, 0];
    }
    const idx = (py * width + px) * 4;
    return [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
  };

  // If the central point is fully outside, return transparent.
  if (x < -1 || y < -1 || x > width || y > height) {
    return [0, 0, 0, 0];
  }

  const c00 = read(x0, y0);
  const c10 = read(x1, y0);
  const c01 = read(x0, y1);
  const c11 = read(x1, y1);

  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let ch = 0; ch < 4; ch++) {
    const top = c00[ch] * (1 - tx) + c10[ch] * tx;
    const bottom = c01[ch] * (1 - tx) + c11[ch] * tx;
    out[ch] = top * (1 - ty) + bottom * ty;
  }
  return out;
}

function getSourceCanvas(
  source: HTMLImageElement | HTMLCanvasElement
): HTMLCanvasElement {
  if (source instanceof HTMLCanvasElement) {
    return source;
  }
  const canvas = document.createElement("canvas");
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo obtener contexto 2D para la imagen fuente.");
  }
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

/**
 * Warps a quadrilateral region from the source image into a rectangular output canvas
 * using a perspective (homography) transform with bilinear sampling.
 *
 * @param source - Source image or canvas.
 * @param srcQuad - Quadrilateral in source coordinates, ordered TL, TR, BR, BL.
 * @param outputWidth - Width of the output canvas in pixels.
 * @param outputHeight - Height of the output canvas in pixels.
 * @returns A canvas containing the warped image.
 */
export function warpPerspective(
  source: HTMLImageElement | HTMLCanvasElement,
  srcQuad: Quad,
  outputWidth: number,
  outputHeight: number
): HTMLCanvasElement {
  const outW = Math.max(1, Math.round(outputWidth));
  const outH = Math.max(1, Math.round(outputHeight));

  const srcCanvas = getSourceCanvas(source);
  const srcCtx = srcCanvas.getContext("2d");
  if (!srcCtx) {
    throw new Error("No se pudo obtener contexto 2D de la fuente.");
  }

  const srcW = srcCanvas.width;
  const srcH = srcCanvas.height;
  const srcImage = srcCtx.getImageData(0, 0, srcW, srcH);
  const srcData = srcImage.data;

  const dstQuad: Quad = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ];

  // Homography mapping source quad -> destination rect.
  const H = computeHomography(srcQuad, dstQuad);
  if (!H) {
    throw new Error("No se pudo calcular la homografía (matriz singular).");
  }

  // We need destination -> source for sampling.
  const Hinv = invert3x3(H);
  if (!Hinv) {
    throw new Error("No se pudo invertir la homografía (matriz singular).");
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) {
    throw new Error("No se pudo obtener contexto 2D de salida.");
  }

  const outImage = outCtx.createImageData(outW, outH);
  const outData = outImage.data;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const srcPt = applyHomography(Hinv, x, y);
      const sx = srcPt.x;
      const sy = srcPt.y;

      const idx = (y * outW + x) * 4;
      if (!Number.isFinite(sx) || !Number.isFinite(sy)) {
        outData[idx] = 0;
        outData[idx + 1] = 0;
        outData[idx + 2] = 0;
        outData[idx + 3] = 0;
        continue;
      }

      // Pixels outside source bounds -> transparent black.
      if (sx < 0 || sy < 0 || sx > srcW - 1 || sy > srcH - 1) {
        outData[idx] = 0;
        outData[idx + 1] = 0;
        outData[idx + 2] = 0;
        outData[idx + 3] = 0;
        continue;
      }

      const [r, g, bCh, a] = sampleBilinear(srcData, srcW, srcH, sx, sy);
      outData[idx] = clamp(Math.round(r), 0, 255);
      outData[idx + 1] = clamp(Math.round(g), 0, 255);
      outData[idx + 2] = clamp(Math.round(bCh), 0, 255);
      outData[idx + 3] = clamp(Math.round(a), 0, 255);
    }
  }

  outCtx.putImageData(outImage, 0, 0);
  return outCanvas;
}

function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Estimates the aspect ratio (width / height) of a quadrilateral by averaging
 * the lengths of opposite edges. Quad order: TL, TR, BR, BL.
 */
function quadAverageSides(quad: Quad): { avgWidth: number; avgHeight: number } {
  const [tl, tr, br, bl] = quad;
  const topWidth = distance(tl, tr);
  const bottomWidth = distance(bl, br);
  const leftHeight = distance(tl, bl);
  const rightHeight = distance(tr, br);
  return {
    avgWidth: (topWidth + bottomWidth) / 2,
    avgHeight: (leftHeight + rightHeight) / 2,
  };
}

export function quadToAspectRatio(quad: Quad): number {
  const { avgWidth, avgHeight } = quadAverageSides(quad);
  if (avgHeight < 1e-6) {
    return 1;
  }
  const ratio = avgWidth / avgHeight;
  return ratio > 0 ? ratio : 1;
}

/**
 * Output size proportional to the real pixel lengths of the quad's opposite sides,
 * scaled so the longest side never exceeds maxSide (1024 by default), keeping aspect.
 */
export function quadToOutputSize(quad: Quad, maxSide = 1024): { width: number; height: number } {
  const { avgWidth, avgHeight } = quadAverageSides(quad);
  const longest = Math.max(avgWidth, avgHeight);
  if (longest < 1e-6) return { width: 512, height: 512 };
  const scale = maxSide / longest;
  return {
    width: Math.max(64, Math.round(avgWidth * scale)),
    height: Math.max(64, Math.round(avgHeight * scale)),
  };
}

/**
 * Returns a default quadrilateral (TL, TR, BR, BL) centered inside an image of the
 * given size, with reasonable margins, matching the requested aspect ratio.
 */
export function defaultQuadForAspect(
  width: number,
  height: number,
  ratio: number
): Quad {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const safeRatio = ratio > 1e-6 && Number.isFinite(ratio) ? ratio : 1;

  const margin = Math.min(w, h) * 0.1;
  const maxW = Math.max(1, w - margin * 2);
  const maxH = Math.max(1, h - margin * 2);

  let quadW = maxW;
  let quadH = quadW / safeRatio;
  if (quadH > maxH) {
    quadH = maxH;
    quadW = quadH * safeRatio;
  }

  const left = (w - quadW) / 2;
  const top = (h - quadH) / 2;
  const right = left + quadW;
  const bottom = top + quadH;

  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
}


type DetectOptions = {
  targetAspect?: number;
  downscale?: number;
};

// Canvas chico reutilizable para no asignar memoria en cada lectura de cámara.
let detectCanvas: HTMLCanvasElement | null = null;

/**
 * Best-effort book/page quadrilateral detection from a canvas/image source.
 * Runs on a downscaled grayscale buffer (Sobel + threshold + contour-ish scan).
 * Returns a quad in source-pixel coordinates, or null when confidence is low.
 */
export function detectBookQuad(source: CanvasImageSource, options: DetectOptions = {}): { quad: Quad; score: number } | null {
  const sw = (source as any).naturalWidth ?? (source as any).videoWidth ?? (source as any).width ?? 0;
  const sh = (source as any).naturalHeight ?? (source as any).videoHeight ?? (source as any).height ?? 0;
  if (!sw || !sh) return null;

  const maxDim = options.downscale ?? 180;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(80, Math.round(sw * scale));
  const h = Math.max(80, Math.round(sh * scale));
  if (!detectCanvas) detectCanvas = document.createElement('canvas');
  if (detectCanvas.width !== w || detectCanvas.height !== h) {
    detectCanvas.width = w;
    detectCanvas.height = h;
  }
  const ctx = detectCanvas.getContext('2d', { willReadFrequently: true });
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
  // Umbral más tolerante para lomos de bajo contraste o fondos cargados.
  const threshold = maxMag * 0.16;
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
  if (edgeCount < area * 0.006 || maxX - minX < w * 0.12 || maxY - minY < h * 0.15) return null;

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
  if (bw < w * 0.08 || bh < h * 0.15) return null;

  // aspect confidence (permite lomos verticales angostos sin penalizar su área)
  const detectedRatio = bw / Math.max(1, bh);
  const target = options.targetAspect ?? detectedRatio;
  const aspectScore = 1 - Math.min(1, Math.abs(Math.log(detectedRatio / target)) / 1.5);
  const areaScore = Math.min(1, (bw * bh) / (area * (target < 0.3 ? 0.2 : 0.65)));
  const fillScore = Math.min(1, edgeCount / (area * 0.08));
  const centerScore = 1 - Math.min(1, Math.hypot((minX + maxX) / 2 - w / 2, (minY + maxY) / 2 - h / 2) / (Math.hypot(w, h) / 2));
  const score = aspectScore * 0.45 + areaScore * 0.2 + fillScore * 0.2 + centerScore * 0.15;
  if (score < 0.22) return null;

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
