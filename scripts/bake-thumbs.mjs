import { createServer } from 'node:http';
import { readFileSync, readdirSync, writeFileSync, rmSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GLB_DIR = join(ROOT, 'public', 'models', 'furniture');
const THUMB_DIR = join(ROOT, 'public', 'thumbs', 'furniture');
const THREE_DIR = join(ROOT, 'node_modules', 'three');

function catalogModelIds() {
  const source = readFileSync(join(ROOT, 'src', 'data', 'catalog.ts'), 'utf8');
  const ids = [...source.matchAll(/modelPath:\s*m\('([^']+)'\)/g)].map((m) => m[1]);
  return [...new Set(ids)].filter((id) => existsSyncSafe(join(GLB_DIR, `${id}.glb`)));
}

function existsSyncSafe(path) {
  try { return statSync(path).isFile(); } catch { return false; }
}

const HTML = `<!doctype html>
<html><head><meta charset="utf-8" />
<script type="importmap">
{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}
</script></head>
<body style="margin:0;background:transparent">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SIZE = 320;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
const DIRECTION = new THREE.Vector3(4.1, 3.0, 5.3).normalize();

scene.add(new THREE.AmbientLight(0xFFF6EA, 1.05));
scene.add(new THREE.HemisphereLight(0xFFF2DE, 0xB79A88, 1.35));
const key = new THREE.DirectionalLight(0xFFD9B2, 2.35);
key.position.set(4, 6, 6);
scene.add(key);
const fill = new THREE.DirectionalLight(0xD9E9FF, 0.75);
fill.position.set(-5, 3, -4);
scene.add(fill);

const loader = new GLTFLoader();

function cornersOf(box) {
  const out = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

function disposeObject(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.geometry?.dispose?.();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      for (const v of Object.values(m)) { if (v && v.isTexture) v.dispose(); }
      m.dispose?.();
    });
  });
}

window.bakeOne = async (name) => {
  const gltf = await loader.loadAsync('/models/' + name + '.glb');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) throw new Error('caja vacía');
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  root.updateMatrixWorld(true);

  const maxDim = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) || 1;
  camera.position.copy(DIRECTION).multiplyScalar(maxDim * 4 + 6);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  const localBox = new THREE.Box3().setFromObject(root);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const corner of cornersOf(localBox)) {
    const v = corner.clone().applyMatrix4(camera.matrixWorldInverse);
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
  }
  const half = Math.max(maxX - minX, maxY - minY, 0.4) * 0.64;
  camera.left = -half; camera.right = half; camera.top = half; camera.bottom = -half;
  camera.near = Math.max(0.01, camera.position.length() - maxDim * 3);
  camera.far = camera.position.length() + maxDim * 3 + 10;
  camera.updateProjectionMatrix();

  scene.add(root);
  renderer.clear();
  renderer.render(scene, camera);

  const gl = renderer.getContext();
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let nonZero = 0;
  for (let i = 3; i < pixels.length; i += 4) { if (pixels[i] > 8) nonZero++; }
  const dataUrl = renderer.domElement.toDataURL('image/webp', 0.92);

  scene.remove(root);
  disposeObject(root);
  return { dataUrl, nonZero };
};
window.__bakeReady = true;
</script></body></html>`;

const mime = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function createStaticServer() {
  return createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (url === '/__bake.html') {
      res.writeHead(200, { 'content-type': mime['.html'] });
      res.end(HTML);
      return;
    }
    let filePath;
    if (url.startsWith('/models/')) filePath = join(GLB_DIR, decodeURIComponent(url.slice('/models/'.length)));
    else if (url.startsWith('/three/')) filePath = join(THREE_DIR, decodeURIComponent(url.slice('/three/'.length)));
    else { res.writeHead(404); res.end('no encontrado'); return; }

    const safe = resolve(filePath);
    if (!safe.startsWith(ROOT)) { res.writeHead(403); res.end('fuera de raíz'); return; }
    try {
      const body = readFileSync(safe);
      const ext = safe.slice(safe.lastIndexOf('.'));
      res.writeHead(200, { 'content-type': mime[ext] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end('no encontrado');
    }
  });
}

async function main() {
  const ids = catalogModelIds();
  if (ids.length !== 55) {
    console.warn(`Aviso: se encontraron ${ids.length} modelos referenciados (se esperaban 55).`);
  }
  mkdirSync(THUMB_DIR, { recursive: true });
  const server = createStaticServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/__bake.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__bakeReady === true, { timeout: 30000 });

  let bytes = 0;
  const failures = [];
  for (const id of ids) {
    try {
      const result = await page.evaluate((name) => window.bakeOne(name), id);
      if (!result?.dataUrl?.startsWith('data:image/webp')) throw new Error('WebP no disponible');
      if (!result.nonZero || result.nonZero < 80) throw new Error(`render vacío (pixeles=${result.nonZero})`);
      const base64 = result.dataUrl.split(',')[1];
      const out = join(THUMB_DIR, `${id}.webp`);
      writeFileSync(out, base64, 'base64');
      bytes += statSync(out).size;
    } catch (error) {
      failures.push(`${id}: ${error.message}`);
    }
  }

  await browser.close();
  server.close();

  if (pageErrors.length) console.warn('Errores de página:', pageErrors.join(' | '));
  if (failures.length) {
    console.error('No se generaron todas las miniaturas:\n' + failures.join('\n'));
    process.exitCode = 1;
    return;
  }

  for (const file of readdirSync(THUMB_DIR)) {
    if (file.endsWith('_SE.png')) rmSync(join(THUMB_DIR, file));
  }
  console.log(`Miniaturas generadas: ${ids.length} WebP 320×320 en public/thumbs/furniture/`);
  console.log(`Peso total: ${(bytes / 1024).toFixed(1)} KB · promedio ${(bytes / ids.length / 1024).toFixed(1)} KB`);
}

main().catch((error) => { console.error(error); process.exit(1); });
