export type FloorStyleId = 'tablones' | 'espiga' | 'ajedrez' | 'terrazzo' | 'microcemento' | 'tatami';
export type WallStyleId = 'lisa' | 'rayas' | 'boiserie' | 'ladrillo' | 'papel' | 'listones';
export type WallTarget = 'ambas' | 'izquierda' | 'trasera';
export type CurtainColorId = 'orquidea' | 'lino' | 'salvia' | 'terracota' | 'mostaza';
export type WindowFrameId = 'roble' | 'nogal' | 'crema';

export type SurfaceColor = { id: string; label: string; base: string; accent?: string };
export type SurfaceStyle<T extends string> = { id: T; label: string; colors: SurfaceColor[] };

export type WallFinish = { style: WallStyleId; color: string };

export type RoomSurfaces = {
  floorStyle: FloorStyleId;
  floorColor: string;
  wallTarget: WallTarget;
  wallStyle: WallStyleId;
  wallColor: string;
  leftWall: WallFinish;
  backWall: WallFinish;
  curtainColor: CurtainColorId;
  windowFrame: WindowFrameId;
};

export const FLOOR_STYLES: SurfaceStyle<FloorStyleId>[] = [
  {
    id: 'tablones',
    label: 'Tablones de madera',
    colors: [
      { id: 'nordico', label: 'Nórdico blanqueado', base: '#EDE2D4', accent: '#D8C8B4' },
      { id: 'miel', label: 'Miel', base: '#DFB99B', accent: '#C99B77' },
      { id: 'roble', label: 'Roble natural', base: '#C9A17C', accent: '#AC8261' },
      { id: 'nogal', label: 'Nogal oscuro', base: '#7A5542', accent: '#5C3D31' },
    ],
  },
  {
    id: 'espiga',
    label: 'Parquet en espiga',
    colors: [
      { id: 'claro', label: 'Claro', base: '#E8D2B6', accent: '#CFB08D' },
      { id: 'dorado', label: 'Dorado', base: '#D6A66F', accent: '#B88752' },
      { id: 'nogal', label: 'Nogal', base: '#8A5E45', accent: '#684331' },
    ],
  },
  {
    id: 'ajedrez',
    label: 'Baldosas ajedrezadas',
    colors: [
      { id: 'crema-salvia', label: 'Crema / Salvia', base: '#F4EBDE', accent: '#BFD2B5' },
      { id: 'crema-terracota', label: 'Crema / Terracota', base: '#F4EBDE', accent: '#D8A08A' },
      { id: 'crema-carbon', label: 'Crema / Carbón', base: '#F1E7DA', accent: '#4E4B4A' },
      { id: 'arena-celeste', label: 'Arena / Celeste gris', base: '#EADCC8', accent: '#B7CBD0' },
    ],
  },
  {
    id: 'terrazzo',
    label: 'Terrazo suave',
    colors: [
      { id: 'crema-pastel', label: 'Crema pastel', base: '#F3E8DA', accent: '#D8A08A' },
      { id: 'gris-perla', label: 'Gris perla', base: '#E3E1DC', accent: '#A9B7B8' },
      { id: 'arena-calido', label: 'Arena cálido', base: '#EDDCC4', accent: '#BFA98D' },
    ],
  },
  {
    id: 'microcemento',
    label: 'Microcemento / Piedra mate',
    colors: [
      { id: 'hueso', label: 'Hueso', base: '#EEE7DC', accent: '#D8D0C3' },
      { id: 'gris-calido', label: 'Gris cálido', base: '#D8D3CB', accent: '#BDB6AC' },
      { id: 'salvia-palido', label: 'Salvia pálido', base: '#DCE5D8', accent: '#BFCDBA' },
    ],
  },
  {
    id: 'tatami',
    label: 'Tatami / Fibra tejida',
    colors: [
      { id: 'paja-clara', label: 'Paja clara', base: '#E5D6A9', accent: '#C8B67E' },
      { id: 'lino-calido', label: 'Lino cálido', base: '#D9C6A4', accent: '#B8A17B' },
    ],
  },
];

export const WALL_STYLES: SurfaceStyle<WallStyleId>[] = [
  {
    id: 'lisa',
    label: 'Pintura lisa mate',
    colors: [
      { id: 'lavanda', label: 'Lavanda', base: '#E5C9EB' },
      { id: 'crema', label: 'Crema', base: '#F1E4D3' },
      { id: 'salvia', label: 'Salvia', base: '#C6D7BF' },
      { id: 'terracota-claro', label: 'Terracota claro', base: '#E6B69F' },
      { id: 'arena', label: 'Arena', base: '#E8D5BA' },
      { id: 'celeste-bruma', label: 'Celeste bruma', base: '#C9DDE3' },
      { id: 'melocoton', label: 'Melocotón', base: '#F4C9AE' },
      { id: 'azul-gris', label: 'Azul gris', base: '#B9C6D2' },
    ],
  },
  {
    id: 'rayas',
    label: 'Rayas verticales finas',
    colors: [
      { id: 'lavanda', label: 'Lavanda', base: '#E7CFEC', accent: '#D4B3DC' },
      { id: 'crema', label: 'Crema', base: '#F3E9DB', accent: '#E2D2BC' },
      { id: 'salvia', label: 'Salvia', base: '#CBDCC5', accent: '#AFC5A7' },
      { id: 'terracota-claro', label: 'Terracota claro', base: '#EBC0AB', accent: '#DDA68C' },
      { id: 'arena', label: 'Arena', base: '#EEDCC2', accent: '#D9BF9C' },
      { id: 'celeste-bruma', label: 'Celeste bruma', base: '#D2E5EA', accent: '#B4D0D8' },
      { id: 'melocoton', label: 'Melocotón', base: '#F7D6BE', accent: '#E9BA9C' },
      { id: 'azul-gris', label: 'Azul gris', base: '#C4D0DC', accent: '#A6B6C6' },
    ],
  },
  {
    id: 'boiserie',
    label: 'Boiserie / Paneles bajos',
    colors: [
      { id: 'lavanda', label: 'Lavanda', base: '#E5C9EB', accent: '#F4E9DA' },
      { id: 'crema', label: 'Crema', base: '#F1E4D3', accent: '#FFF8ED' },
      { id: 'salvia', label: 'Salvia', base: '#C6D7BF', accent: '#F6EFE2' },
      { id: 'terracota-claro', label: 'Terracota claro', base: '#E6B69F', accent: '#FBF0E2' },
      { id: 'arena', label: 'Arena', base: '#E8D5BA', accent: '#FFF7E9' },
      { id: 'celeste-bruma', label: 'Celeste bruma', base: '#C9DDE3', accent: '#F7F2E8' },
      { id: 'melocoton', label: 'Melocotón', base: '#F4C9AE', accent: '#FFF5EA' },
      { id: 'azul-gris', label: 'Azul gris', base: '#B9C6D2', accent: '#F4EEE3' },
    ],
  },
  {
    id: 'ladrillo',
    label: 'Ladrillo suave',
    colors: [
      { id: 'blanco-tiza', label: 'Blanco tiza', base: '#EFE7DE', accent: '#FBF7F1' },
      { id: 'terracota-calido', label: 'Terracota cálido', base: '#C9896F', accent: '#F2E7DA' },
      { id: 'arena', label: 'Arena', base: '#D8BE9C', accent: '#F3E9DA' },
    ],
  },
  {
    id: 'papel',
    label: 'Papel tapiz sutil',
    colors: [
      { id: 'lavanda', label: 'Lavanda', base: '#EADCF0', accent: '#D8BFE2' },
      { id: 'crema', label: 'Crema', base: '#F5EDE1', accent: '#E5D5C1' },
      { id: 'salvia', label: 'Salvia', base: '#D7E4D2', accent: '#BDD1B5' },
      { id: 'terracota-claro', label: 'Terracota claro', base: '#F0CDBB', accent: '#DFAE98' },
      { id: 'arena', label: 'Arena', base: '#F0E1C9', accent: '#DCC7A4' },
      { id: 'celeste-bruma', label: 'Celeste bruma', base: '#DAE9EE', accent: '#BDD5DC' },
      { id: 'melocoton', label: 'Melocotón', base: '#F8DAC5', accent: '#ECC0A5' },
      { id: 'azul-gris', label: 'Azul gris', base: '#CDD8E2', accent: '#B2C0CE' },
    ],
  },
  {
    id: 'listones',
    label: 'Listones verticales de madera',
    colors: [
      { id: 'roble-claro', label: 'Roble claro', base: '#E2C7A4', accent: '#B98D63' },
      { id: 'miel', label: 'Miel', base: '#D2A173', accent: '#A9774B' },
      { id: 'nogal', label: 'Nogal', base: '#8A6047', accent: '#5F3D2E' },
    ],
  },
];

export const CURTAIN_COLORS: { id: CurtainColorId; label: string; hex: string }[] = [
  { id: 'orquidea', label: 'Rosa orquídea', hex: '#DF98D1' },
  { id: 'lino', label: 'Lino crema', hex: '#F4ECE1' },
  { id: 'salvia', label: 'Salvia', hex: '#9CB8A0' },
  { id: 'terracota', label: 'Terracota suave', hex: '#D48A72' },
  { id: 'mostaza', label: 'Mostaza pastel', hex: '#E8C675' },
];

export const WINDOW_FRAMES: { id: WindowFrameId; label: string; hex: string }[] = [
  { id: 'roble', label: 'Roble cálido', hex: '#A8724B' },
  { id: 'nogal', label: 'Nogal', hex: '#6F4A36' },
  { id: 'crema', label: 'Blanco crema', hex: '#F1E7DA' },
];

export const DEFAULT_SURFACES: RoomSurfaces = {
  floorStyle: 'tablones',
  floorColor: 'miel',
  wallTarget: 'ambas',
  wallStyle: 'lisa',
  wallColor: 'lavanda',
  leftWall: { style: 'lisa', color: 'lavanda' },
  backWall: { style: 'lisa', color: 'lavanda' },
  curtainColor: 'orquidea',
  windowFrame: 'roble',
};

function validId<T extends string>(value: unknown, options: { id: T }[], fallback: T): T {
  return options.some((o) => o.id === value) ? value as T : fallback;
}

function validColor(styleId: string, colorId: unknown, options: SurfaceStyle<any>[], fallback: string): string {
  const style = options.find((s) => s.id === styleId);
  return style?.colors.some((c) => c.id === colorId) ? String(colorId) : fallback;
}

export function normalizeSurfaces(value: unknown): RoomSurfaces {
  const raw = value && typeof value === 'object' ? value as Partial<RoomSurfaces> : {};
  const floorStyle = validId(raw.floorStyle, FLOOR_STYLES, DEFAULT_SURFACES.floorStyle);
  const wallStyle = validId(raw.wallStyle, WALL_STYLES, DEFAULT_SURFACES.wallStyle);
  const wallTarget = raw.wallTarget === 'izquierda' || raw.wallTarget === 'trasera' ? raw.wallTarget : 'ambas';
  const leftRaw = raw.leftWall && typeof raw.leftWall === 'object' ? raw.leftWall : DEFAULT_SURFACES.leftWall;
  const backRaw = raw.backWall && typeof raw.backWall === 'object' ? raw.backWall : DEFAULT_SURFACES.backWall;
  const leftStyle = validId(leftRaw.style, WALL_STYLES, DEFAULT_SURFACES.leftWall.style);
  const backStyle = validId(backRaw.style, WALL_STYLES, DEFAULT_SURFACES.backWall.style);
  return {
    floorStyle,
    floorColor: validColor(floorStyle, raw.floorColor, FLOOR_STYLES, DEFAULT_SURFACES.floorColor),
    wallTarget,
    wallStyle,
    wallColor: validColor(wallStyle, raw.wallColor, WALL_STYLES, DEFAULT_SURFACES.wallColor),
    leftWall: { style: leftStyle, color: validColor(leftStyle, leftRaw.color, WALL_STYLES, DEFAULT_SURFACES.leftWall.color) },
    backWall: { style: backStyle, color: validColor(backStyle, backRaw.color, WALL_STYLES, DEFAULT_SURFACES.backWall.color) },
    curtainColor: validId(raw.curtainColor, CURTAIN_COLORS, DEFAULT_SURFACES.curtainColor),
    windowFrame: validId(raw.windowFrame, WINDOW_FRAMES, DEFAULT_SURFACES.windowFrame),
  };
}

export function floorColors(style: FloorStyleId): SurfaceColor[] {
  return FLOOR_STYLES.find((s) => s.id === style)?.colors ?? [];
}

export function wallColors(style: WallStyleId): SurfaceColor[] {
  return WALL_STYLES.find((s) => s.id === style)?.colors ?? [];
}

export function curtainHex(id: CurtainColorId): string {
  return CURTAIN_COLORS.find((c) => c.id === id)?.hex ?? '#DF98D1';
}

export function frameHex(id: WindowFrameId): string {
  return WINDOW_FRAMES.find((f) => f.id === id)?.hex ?? '#A8724B';
}

/** Aplica un acabado a una pared, a las dos o a la seleccionada en el selector. */
export function wallTargetPatch(
  target: WallTarget,
  style: WallStyleId,
  color: string,
): Partial<RoomSurfaces> {
  const finish = { style, color };
  if (target === 'izquierda') return { leftWall: finish, wallStyle: style, wallColor: color };
  if (target === 'trasera') return { backWall: finish, wallStyle: style, wallColor: color };
  return { leftWall: finish, backWall: finish, wallStyle: style, wallColor: color };
}
