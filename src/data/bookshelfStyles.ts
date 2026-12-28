export type BookshelfStyleId = 'classic' | 'arched' | 'ladder' | 'low_credenza' | 'modular_cubes';

export type ShelfSegment = { minX: number; maxX: number };

export type ShelfLevel = {
  shelf: number;
  /** Altura de la cara superior del tablero donde apoyan los libros. */
  y: number;
  /** Altura libre hasta el tablero/remate superior. */
  clearance: number;
  /** Tramos horizontales útiles (en modular_cubes hay varios nichos por fila). */
  segments: ShelfSegment[];
};

export type BookshelfStyle = {
  id: BookshelfStyleId;
  label: string;
  shortLabel: string;
  description: string;
  shelvesY: number[];
  innerWidth: number;
  innerDepth: number;
  shelfClearance: number;
  levels: ShelfLevel[];
  colorVariants: { id: string; label: string; tint: string | null }[];
  defaultColor: string;
};

export type BookZone = {
  shelf: number;
  segment: number;
  y: number;
  clearance: number;
  minX: number;
  maxX: number;
};

const oneSegment = (minX: number, maxX: number): ShelfSegment[] => [{ minX, maxX }];

export const SHELF_STYLES: Record<BookshelfStyleId, BookshelfStyle> = {
  classic: {
    id: 'classic',
    label: 'Clásica',
    shortLabel: 'Clásica',
    description: 'Biblioteca alta de cuatro niveles, cornisa escalonada y madera cálida.',
    shelvesY: [0.15, 0.67, 1.19, 1.71],
    innerWidth: 1.4,
    innerDepth: 0.3,
    shelfClearance: 0.47,
    levels: [
      { shelf: 0, y: 0.15, clearance: 0.47, segments: oneSegment(-0.7, 0.7) },
      { shelf: 1, y: 0.67, clearance: 0.47, segments: oneSegment(-0.7, 0.7) },
      { shelf: 2, y: 1.19, clearance: 0.47, segments: oneSegment(-0.7, 0.7) },
      { shelf: 3, y: 1.71, clearance: 0.47, segments: oneSegment(-0.7, 0.7) },
    ],
    colorVariants: [
      { id: 'natural', label: 'Roble', tint: '#B8875E' },
      { id: 'crema', label: 'Crema', tint: '#F2E4CF' },
      { id: 'terracota', label: 'Terracota', tint: '#D8A08A' },
      { id: 'salvia', label: 'Salvia', tint: '#BFD2B5' },
    ],
    defaultColor: 'natural',
  },
  arched: {
    id: 'arched',
    label: 'De arco',
    shortLabel: 'Arco',
    description: 'Remate semicircular, patas finas y tonos suaves.',
    shelvesY: [0.38, 0.96, 1.49],
    innerWidth: 1.62,
    innerDepth: 0.3,
    shelfClearance: 0.55,
    levels: [
      { shelf: 0, y: 0.38, clearance: 0.55, segments: oneSegment(-0.81, 0.81) },
      { shelf: 1, y: 0.96, clearance: 0.5, segments: oneSegment(-0.81, 0.81) },
      { shelf: 2, y: 1.49, clearance: 0.42, segments: oneSegment(-0.76, 0.76) },
    ],
    colorVariants: [
      { id: 'crema', label: 'Crema', tint: '#F2E4CF' },
      { id: 'roble_claro', label: 'Roble claro', tint: '#E5C79E' },
      { id: 'salvia', label: 'Verde salvia', tint: '#BFD2B5' },
    ],
    defaultColor: 'crema',
  },
  ladder: {
    id: 'ladder',
    label: 'Escalera industrial',
    shortLabel: 'Escalera',
    description: 'Estructura metálica y tablas escalonadas más angostas arriba.',
    shelvesY: [0.28, 0.76, 1.24, 1.7],
    innerWidth: 1.72,
    innerDepth: 0.32,
    shelfClearance: 0.46,
    levels: [
      { shelf: 0, y: 0.28, clearance: 0.46, segments: oneSegment(-0.86, 0.86) },
      { shelf: 1, y: 0.76, clearance: 0.46, segments: oneSegment(-0.78, 0.78) },
      { shelf: 2, y: 1.24, clearance: 0.44, segments: oneSegment(-0.7, 0.7) },
      { shelf: 3, y: 1.7, clearance: 0.36, segments: oneSegment(-0.62, 0.62) },
    ],
    colorVariants: [
      { id: 'negro', label: 'Metal oscuro', tint: '#4A4A50' },
      { id: 'dorado', label: 'Dorado', tint: '#D2AD68' },
      { id: 'natural', label: 'Roble', tint: '#C79F80' },
    ],
    defaultColor: 'negro',
  },
  low_credenza: {
    id: 'low_credenza',
    label: 'Baja ancha',
    shortLabel: 'Baja',
    description: 'Dos estantes largos con patas nórdicas.',
    shelvesY: [0.36, 0.98],
    innerWidth: 1.8,
    innerDepth: 0.34,
    shelfClearance: 0.58,
    levels: [
      { shelf: 0, y: 0.36, clearance: 0.58, segments: oneSegment(-0.9, 0.9) },
      { shelf: 1, y: 0.98, clearance: 0.54, segments: oneSegment(-0.9, 0.9) },
    ],
    colorVariants: [
      { id: 'nordico', label: 'Nórdico', tint: '#E8D3B8' },
      { id: 'roble', label: 'Roble', tint: '#C79F80' },
      { id: 'crema', label: 'Crema', tint: '#F2E4CF' },
    ],
    defaultColor: 'nordico',
  },
  modular_cubes: {
    id: 'modular_cubes',
    label: 'Modular asimétrica',
    shortLabel: 'Modular',
    description: 'Nichos de distintos tamaños con divisorias limpias.',
    shelvesY: [0.34, 0.98],
    innerWidth: 1.68,
    innerDepth: 0.32,
    shelfClearance: 0.6,
    levels: [
      {
        shelf: 0,
        y: 0.34,
        clearance: 0.6,
        segments: [
          { minX: -0.84, maxX: -0.31 },
          { minX: -0.27, maxX: 0.27 },
          { minX: 0.31, maxX: 0.84 },
        ],
      },
      {
        shelf: 1,
        y: 0.98,
        clearance: 0.58,
        segments: [
          { minX: -0.84, maxX: 0.02 },
          { minX: 0.06, maxX: 0.84 },
        ],
      },
    ],
    colorVariants: [
      { id: 'natural', label: 'Roble', tint: null },
      { id: 'crema', label: 'Crema', tint: '#F2E4CF' },
      { id: 'salvia', label: 'Salvia', tint: '#BFD2B5' },
    ],
    defaultColor: 'natural',
  },
};

export const BOOKSHELF_STYLE_IDS = Object.keys(SHELF_STYLES) as BookshelfStyleId[];

export function isBookshelfStyleId(value: unknown): value is BookshelfStyleId {
  return typeof value === 'string' && value in SHELF_STYLES;
}

export function getBookZones(styleId: BookshelfStyleId): BookZone[] {
  return SHELF_STYLES[styleId].levels.flatMap((level) =>
    level.segments.map((seg, segment) => ({
      shelf: level.shelf,
      segment,
      y: level.y,
      clearance: level.clearance,
      minX: seg.minX,
      maxX: seg.maxX,
    })),
  );
}

/** Devuelve el nicho válido más cercano a (shelf, x). */
export function findBookZone(styleId: BookshelfStyleId, shelf: number, x: number): BookZone {
  const zones = getBookZones(styleId);
  const s = Math.round(Number.isFinite(shelf) ? shelf : 0);
  const sameShelf = zones.filter((z) => z.shelf === s);
  const candidates = sameShelf.length ? sameShelf : zones;
  let best = candidates[0];
  let bestDist = Infinity;
  for (const z of candidates) {
    const dist = x < z.minX ? z.minX - x : x > z.maxX ? x - z.maxX : 0;
    if (dist < bestDist) { bestDist = dist; best = z; }
  }
  return best;
}

export function clampToZone(zone: BookZone, x: number, halfWidth: number): number {
  const min = zone.minX + halfWidth;
  const max = zone.maxX - halfWidth;
  if (min > max) return (zone.minX + zone.maxX) / 2;
  return Math.min(max, Math.max(min, x));
}
