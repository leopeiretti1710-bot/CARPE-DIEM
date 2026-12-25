import * as THREE from 'three';
import type { FloorStyleId, WallStyleId } from '../data/roomSurfaces';
import { makeTexture, roundedRect } from './canvas';

type RGB = { r: number; g: number; b: number };

function rgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return { r: 220, g: 205, b: 190 };
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mix(a: string, b: string, t: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  const to = (x: number) => Math.round(x).toString(16).padStart(2, '0');
  return `#${to(ca.r + (cb.r - ca.r) * t)}${to(ca.g + (cb.g - ca.g) * t)}${to(ca.b + (cb.b - ca.b) * t)}`;
}

function seedFrom(...parts: string[]): number {
  let seed = 2166136261;
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) seed = Math.imul(seed ^ part.charCodeAt(i), 16777619) >>> 0;
  }
  return seed;
}

function randomFrom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Ajusta el filtrado anisotrópico al máximo disponible en el renderer. */
export function configureSurfaceTexture(texture: THREE.CanvasTexture, maxAnisotropy: number): void {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.max(1, Math.min(16, maxAnisotropy || 8));
  texture.needsUpdate = true;
}

function finishTexture(texture: THREE.CanvasTexture, repeatX: number, repeatY: number): THREE.CanvasTexture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function drawFloor(ctx: CanvasRenderingContext2D, style: FloorStyleId, base: string, accent: string): void {
  const S = 1024;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  if (style === 'tablones') {
    const rows = 10;
    const rowH = S / rows;
    const plankW = S / 5;
    const rand = randomFrom(seedFrom(style, base, accent));
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 === 0 ? 0 : -plankW / 2;
      for (let col = -1; col < 6; col++) {
        const x = col * plankW + offset;
        const y = row * rowH;
        ctx.fillStyle = mix(base, accent, 0.12 + rand() * 0.5);
        roundedRect(ctx, x + 2, y + 2, plankW - 4, rowH - 4, 5);
        ctx.fill();
        ctx.strokeStyle = rgba(accent, 0.32);
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let grain = 0; grain < 4; grain++) {
          const gy = y + 18 + grain * 19;
          ctx.strokeStyle = grain % 2 === 0 ? 'rgba(255,248,235,0.20)' : rgba(accent, 0.14);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + 12, gy);
          ctx.bezierCurveTo(x + plankW * 0.35, gy - 4, x + plankW * 0.7, gy + 4, x + plankW - 12, gy);
          ctx.stroke();
        }
      }
    }
    return;
  }

  if (style === 'espiga') {
    const cell = 128;
    const rand = randomFrom(seedFrom(style, base, accent));
    ctx.fillStyle = mix(base, accent, 0.18);
    ctx.fillRect(0, 0, S, S);
    for (let row = -1; row <= 9; row++) {
      for (let col = -1; col <= 9; col++) {
        const cx = col * cell + cell / 2;
        const cy = row * cell + cell / 2;
        const angle = (row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = mix(base, accent, 0.1 + rand() * 0.42);
        roundedRect(ctx, -cell * 0.72, -20, cell * 1.44, 40, 4);
        ctx.fill();
        ctx.strokeStyle = rgba(accent, 0.28);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }
    return;
  }

  if (style === 'ajedrez') {
    const tiles = 8;
    const size = S / tiles;
    for (let row = 0; row < tiles; row++) {
      for (let col = 0; col < tiles; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? base : accent;
        roundedRect(ctx, col * size + 2, row * size + 2, size - 4, size - 4, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    return;
  }

  if (style === 'terrazzo') {
    const rand = randomFrom(seedFrom(style, base, accent));
    const chips = [accent, mix(accent, '#FFFFFF', 0.55), mix(accent, '#8D8D8D', 0.35), mix(base, '#FFFFFF', 0.6)];
    for (let i = 0; i < 720; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 3 + rand() * 15;
      ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
      ctx.globalAlpha = 0.55 + rand() * 0.35;
      ctx.beginPath();
      const sides = 4 + Math.floor(rand() * 3);
      for (let p = 0; p < sides; p++) {
        const a = (p / sides) * Math.PI * 2 + rand() * 0.4;
        const px = x + Math.cos(a) * r * (0.65 + rand() * 0.5);
        const py = y + Math.sin(a) * r * (0.65 + rand() * 0.5);
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  if (style === 'microcemento') {
    const rand = randomFrom(seedFrom(style, base, accent));
    for (let i = 0; i < 260; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 30 + rand() * 160;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, rgba(i % 2 ? accent : '#FFFFFF', 0.08 + rand() * 0.08));
      grad.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const vignette = ctx.createLinearGradient(0, 0, S, S);
    vignette.addColorStop(0, 'rgba(255,255,255,0.16)');
    vignette.addColorStop(1, rgba(accent, 0.12));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, S, S);
    return;
  }

  // tatami
  const panels = 4;
  const size = S / panels;
  for (let row = 0; row < panels; row++) {
    for (let col = 0; col < panels; col++) {
      const x = col * size;
      const y = row * size;
      ctx.fillStyle = mix(base, accent, (row + col) % 2 === 0 ? 0.08 : 0.2);
      ctx.fillRect(x + 4, y + 4, size - 8, size - 8);
      ctx.strokeStyle = rgba(accent, 0.55);
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 5, y + 5, size - 10, size - 10);
      ctx.strokeStyle = rgba(base, 0.8);
      ctx.lineWidth = 1.4;
      for (let strip = 10; strip < size - 8; strip += 8) {
        ctx.beginPath();
        ctx.moveTo(x + strip, y + 10);
        ctx.lineTo(x + strip, y + size - 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 10, y + strip);
        ctx.lineTo(x + size - 10, y + strip);
        ctx.stroke();
      }
    }
  }
}

function drawWall(ctx: CanvasRenderingContext2D, style: WallStyleId, base: string, accent: string): void {
  const S = 512;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  if (style === 'lisa') {
    const vertical = ctx.createLinearGradient(0, 0, 0, S);
    vertical.addColorStop(0, 'rgba(255,255,255,0.42)');
    vertical.addColorStop(0.4, 'rgba(255,255,255,0.06)');
    vertical.addColorStop(1, rgba(accent, 0.16));
    ctx.fillStyle = vertical;
    ctx.fillRect(0, 0, S, S);
    return;
  }

  if (style === 'rayas') {
    ctx.fillStyle = accent;
    for (let x = 0; x < S; x += 48) ctx.fillRect(x, 0, 11, S);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let x = 13; x < S; x += 48) ctx.fillRect(x, 0, 3, S);
    const soft = ctx.createLinearGradient(0, 0, 0, S);
    soft.addColorStop(0, 'rgba(255,255,255,0.22)');
    soft.addColorStop(1, rgba(accent, 0.12));
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, S, S);
    return;
  }

  if (style === 'boiserie') {
    ctx.fillStyle = mix(base, accent, 0.42);
    ctx.fillRect(0, S * 0.62, S, S * 0.38);
    ctx.fillStyle = accent;
    ctx.fillRect(0, S * 0.6, S, 9);
    ctx.fillStyle = rgba(accent, 0.5);
    for (let col = 0; col < 4; col++) {
      const x = col * (S / 4);
      ctx.strokeStyle = rgba(accent, 0.75);
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 13, S * 0.68, S / 4 - 26, S * 0.24);
      ctx.strokeStyle = rgba('#FFFFFF', 0.5);
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 20, S * 0.71, S / 4 - 40, S * 0.18);
    }
    const top = ctx.createLinearGradient(0, 0, 0, S);
    top.addColorStop(0, 'rgba(255,255,255,0.28)');
    top.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, S, S * 0.6);
    return;
  }

  if (style === 'ladrillo') {
    const mortar = mix(base, '#FFFFFF', 0.55);
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, S, S);
    const bw = 168;
    const bh = 58;
    const rand = randomFrom(seedFrom(style, base, accent));
    for (let row = -1; row < 11; row++) {
      const offset = row % 2 === 0 ? 0 : -bw / 2;
      for (let col = -1; col < 5; col++) {
        const x = col * bw + offset + 3;
        const y = row * bh + 3;
        ctx.fillStyle = mix(base, accent, 0.12 + rand() * 0.28);
        roundedRect(ctx, x, y, bw - 6, bh - 6, 6);
        ctx.fill();
      }
    }
    return;
  }

  if (style === 'papel') {
    ctx.fillStyle = mix(base, '#FFFFFF', 0.08);
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = rgba(accent, 0.34);
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const x = col * 64 + (row % 2 ? 32 : 0);
        const y = row * 64;
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 12);
        ctx.quadraticCurveTo(x + 52, y + 32, x + 32, y + 52);
        ctx.quadraticCurveTo(x + 12, y + 32, x + 32, y + 12);
        ctx.stroke();
        ctx.fillStyle = rgba(accent, 0.22);
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  // listones
  const slat = 52;
  for (let x = 0; x < S; x += slat) {
    const grad = ctx.createLinearGradient(x, 0, x + slat, 0);
    grad.addColorStop(0, mix(base, accent, 0.5));
    grad.addColorStop(0.35, base);
    grad.addColorStop(0.8, mix(base, '#FFFFFF', 0.14));
    grad.addColorStop(1, mix(base, accent, 0.42));
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slat - 3, S);
    ctx.fillStyle = rgba(accent, 0.35);
    ctx.fillRect(x + slat - 3, 0, 3, S);
  }
}

export function createFloorTexture(style: FloorStyleId, base: string, accent = base): THREE.CanvasTexture {
  const texture = makeTexture(1024, 1024, (ctx) => drawFloor(ctx, style, base, accent));
  return finishTexture(texture, 1.6, 1.6);
}

export function createWallTexture(style: WallStyleId, base: string, accent = base): THREE.CanvasTexture {
  const texture = makeTexture(512, 512, (ctx) => drawWall(ctx, style, base, accent));
  return finishTexture(texture, 1.3, 1);
}
