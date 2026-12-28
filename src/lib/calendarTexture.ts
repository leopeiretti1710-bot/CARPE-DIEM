import * as THREE from 'three';
import { roundedRect } from './canvas';
import type { CalendarEvent } from '../data/library';

export const MONTHS_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const DAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const CAL_LAYOUT = {
  w: 1024,
  h: 1280,
  headerH: 210,
  weekY: 260,
  gridX: 64,
  gridY: 300,
  cols: 7,
  rows: 6,
  cellW: 128,
  cellH: 140,
};

export function monthKey(year: number, month1: number): string {
  return `${year}-${String(month1).padStart(2, '0')}`;
}
export function dateKey(year: number, month1: number, day: number): string {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
export function parseMonthKey(key: string): { year: number; month: number } {
  const [yRaw, mRaw] = key.split('-').map(Number);
  const fallback = new Date();
  const year = Number.isFinite(yRaw) && yRaw > 0 ? Math.floor(yRaw) : fallback.getFullYear();
  const month = Number.isFinite(mRaw) && mRaw >= 1 && mRaw <= 12 ? Math.floor(mRaw) : fallback.getMonth() + 1;
  return { year, month };
}
export function addMonths(key: string, delta: number): string {
  const { year, month } = parseMonthKey(key);
  const d = new Date(year, month - 1 + delta, 1);
  return monthKey(d.getFullYear(), d.getMonth() + 1);
}
/** Fecha local (no UTC) para que "Hoy" no se corra con la zona horaria. */
export function localDateKey(date: Date = new Date()): string {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}
export function localMonthKey(date: Date = new Date()): string {
  return monthKey(date.getFullYear(), date.getMonth() + 1);
}

export function dayFromUV(u: number, v: number, year: number, month1: number): number | null {
  // UV origin bottom-left; canvas origin top-left
  const px = u * CAL_LAYOUT.w;
  const py = (1 - v) * CAL_LAYOUT.h;
  const { gridX, gridY, cellW, cellH, cols, rows } = CAL_LAYOUT;
  if (px < gridX || px > gridX + cols * cellW) return null;
  if (py < gridY || py > gridY + rows * cellH) return null;
  const col = Math.floor((px - gridX) / cellW);
  const row = Math.floor((py - gridY) / cellH);
  const first = new Date(year, month1 - 1, 1);
  const offset = (first.getDay() + 6) % 7; // monday=0
  const daysInMonth = new Date(year, month1, 0).getDate();
  const day = row * 7 + col - offset + 1;
  if (day < 1 || day > daysInMonth) return null;
  return day;
}

export type CalendarTextureOptions = {
  year: number;
  month: number; // 1-12
  events: CalendarEvent[];
  selectedDate?: string | null;
  hoveredDay?: number | null;
};

function dotColor(ev: CalendarEvent): string {
  if (ev.priority === 'high') return '#D86B63';
  if (ev.block_type === 'focus') return '#7AA6D6';
  if (ev.block_type === 'task') return '#D8A85A';
  if (ev.priority === 'low') return '#A8C7A0';
  return '#7FB59A';
}

export function drawCalendarCanvas(opts: CalendarTextureOptions): HTMLCanvasElement {
  const { year, month, events, selectedDate, hoveredDay } = opts;
  const m = Math.max(1, Math.min(12, month));
  const canvas = document.createElement('canvas');
  canvas.width = CAL_LAYOUT.w;
  canvas.height = CAL_LAYOUT.h;
  const ctx = canvas.getContext('2d')!;

  const prefix = monthKey(year, m);

  ctx.fillStyle = '#FFF9F1';
  roundedRect(ctx, 8, 8, 1008, 1264, 40);
  ctx.fill();
  ctx.strokeStyle = '#E8D7C6';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Header
  const header = ctx.createLinearGradient(0, 0, 1024, 220);
  header.addColorStop(0, '#D86B63');
  header.addColorStop(1, '#E28A74');
  ctx.fillStyle = header;
  roundedRect(ctx, 8, 8, 1008, 210, 40);
  ctx.fill();
  // flatten bottom of header
  ctx.fillRect(8, 170, 1008, 48);

  ctx.fillStyle = '#FFF8F2';
  ctx.font = '700 88px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(MONTHS_ES[m - 1], 72, 122);
  ctx.font = '500 44px Georgia, serif';
  ctx.fillStyle = 'rgba(255,248,242,0.92)';
  ctx.fillText(String(year), 72, 182);

  // Weekday row (centered, full labels)
  const { gridX, gridY, cellW, cellH } = CAL_LAYOUT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 34px Arial, sans-serif';
  DAYS_ES.forEach((d, i) => {
    const cx = gridX + i * cellW + cellW / 2;
    ctx.fillStyle = i >= 5 ? '#B07A6A' : '#7A665B';
    ctx.fillText(d, cx, CAL_LAYOUT.weekY);
  });

  // grid lines
  ctx.strokeStyle = '#ECDDD0';
  ctx.lineWidth = 2;
  for (let row = 0; row <= 6; row++) {
    const y = gridY + row * cellH;
    ctx.beginPath();
    ctx.moveTo(gridX, y);
    ctx.lineTo(gridX + 7 * cellW, y);
    ctx.stroke();
  }
  for (let col = 0; col <= 7; col++) {
    const x = gridX + col * cellW;
    ctx.beginPath();
    ctx.moveTo(x, gridY);
    ctx.lineTo(x, gridY + 6 * cellH);
    ctx.stroke();
  }

  const first = new Date(year, m - 1, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, m, 0).getDate();
  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const slot = offset + day - 1;
    const row = Math.floor(slot / 7);
    const col = slot % 7;
    const x = gridX + col * cellW;
    const y = gridY + row * cellH;
    const cx = x + cellW / 2;
    const key = dateKey(year, m, day);
    // Se valida año + mes + día: resaltar "Hoy" nunca depende de un mes distinto.
    const isToday = year === todayYear && m === todayMonth && day === todayDay;
    const isSelected = selectedDate === key;
    const isHovered = hoveredDay === day;

    if (isHovered && !isSelected) {
      ctx.fillStyle = 'rgba(216,107,99,0.08)';
      roundedRect(ctx, x + 6, y + 6, cellW - 12, cellH - 12, 16);
      ctx.fill();
    }
    if (isSelected) {
      ctx.fillStyle = 'rgba(216,107,99,0.14)';
      roundedRect(ctx, x + 6, y + 6, cellW - 12, cellH - 12, 16);
      ctx.fill();
      ctx.strokeStyle = '#D86B63';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // day number
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isToday) {
      ctx.fillStyle = '#D86B63';
      ctx.beginPath();
      ctx.arc(cx, y + 42, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF8F2';
    } else {
      ctx.fillStyle = isSelected ? '#B8554D' : '#5A4A42';
    }
    ctx.font = isToday || isSelected ? '700 40px Arial, sans-serif' : '500 38px Arial, sans-serif';
    ctx.fillText(String(day), cx, y + 44);

    const dayEvents = events
      .filter((e) => e.event_date.startsWith(prefix) && Number(e.event_date.slice(8, 10)) === day)
      .slice(0, 3);
    dayEvents.forEach((ev, i) => {
      const dotX = cx - ((dayEvents.length - 1) * 14) / 2 + i * 14;
      ctx.fillStyle = ev.completed ? '#CFC4BA' : dotColor(ev);
      ctx.beginPath();
      ctx.arc(dotX, y + 100, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // footer line (no clip blocking day 6)
  ctx.strokeStyle = '#EEDFD2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, 1185);
  ctx.lineTo(952, 1185);
  ctx.stroke();

  return canvas;
}

export function makeCalendarTexture(opts: CalendarTextureOptions): THREE.CanvasTexture {
  const canvas = drawCalendarCanvas(opts);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
