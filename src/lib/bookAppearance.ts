import * as THREE from 'three';
import type { LibraryBook } from '../data/library';
import { makeTexture, roundedRect } from './canvas';

export type Palette = { main: string; dark: string; accent: string; text: string };

export const PALETTES: Palette[] = [
  { main: '#E26D63', dark: '#B84F4B', accent: '#FFE3D4', text: '#FFF9F2' },
  { main: '#72B4E8', dark: '#4F86B8', accent: '#DCEFFA', text: '#F7FCFF' },
  { main: '#6BAE75', dark: '#4B8555', accent: '#E1F3E1', text: '#F7FFF6' },
  { main: '#F2C14E', dark: '#C39632', accent: '#FFF1C9', text: '#5A441C' },
  { main: '#9F86C0', dark: '#765F95', accent: '#EDE5F6', text: '#FFF9FF' },
  { main: '#D98F6A', dark: '#A96A4A', accent: '#F9E6D7', text: '#FFF8F1' },
];

export function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function paletteFor(book: LibraryBook): Palette {
  return PALETTES[hash(book.id || book.title) % PALETTES.length];
}

/** Medidas físicas compartidas por estante e inspector (ancho de lomo, alto, fondo). */
export function sizeFor(book: LibraryBook): [number, number, number] {
  const h = (book.height_cm ? book.height_cm / 35 : 0.95) * 0.56;
  const w = (book.thickness_cm ? book.thickness_cm / 8 : 0.2) * 0.34;
  const d = (book.width_cm ? book.width_cm / 24 : 0.9) * 0.3;
  return [
    THREE.MathUtils.clamp(w, 0.08, 0.18),
    THREE.MathUtils.clamp(h, 0.42, 0.62),
    THREE.MathUtils.clamp(d, 0.2, 0.34),
  ];
}

/** Extensión horizontal real del libro según esté de lomo o de tapa. */
export function footprintWidth(book: LibraryBook): number {
  const [w, , d] = sizeFor(book);
  return book.display_mode === 'cover' ? d : w;
}

export function createFallbackCoverTexture(book: LibraryBook, palette = paletteFor(book)): THREE.CanvasTexture {
  return makeTexture(512, 768, (ctx) => {
    roundedRect(ctx, 0, 0, 512, 768, 40);
    const grad = ctx.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, palette.main);
    grad.addColorStop(1, palette.dark);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = palette.accent; ctx.lineWidth = 12; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 6;
    ctx.strokeRect(54, 54, 512 - 108, 768 - 108);
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 56px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const words = (book.title || 'Libro').split(/\s+/); const lines: string[] = []; let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > 512 - 130 && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 64, 110 + i * 72));
    ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.font = '28px Georgia, serif';
    ctx.fillText((book.author || 'Autor').slice(0, 28), 64, 768 - 120);
  });
}

/** Lomo vertical legible en la cara frontal (+Z) del libro. */
export function createFallbackSpineTexture(book: LibraryBook, palette = paletteFor(book)): THREE.CanvasTexture {
  return makeTexture(192, 1024, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, palette.dark); grad.addColorStop(1, palette.main);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 192, 1024);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(22, 56, 148, 16);
    ctx.fillRect(22, 1024 - 72, 148, 16);
    ctx.save();
    ctx.translate(96, 512);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let title = (book.title || 'Libro').slice(0, 32);
    while (title.length > 4 && ctx.measureText(title).width > 820) title = title.slice(0, -1);
    ctx.fillText(title, 0, 0);
    ctx.restore();
  });
}
