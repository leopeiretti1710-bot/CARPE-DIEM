import { create } from 'zustand';
import { CATALOG_BY_ID, type CatalogItem } from '../data/catalog';
import { getCurrentUserId, getSupabase } from '../lib/supabase';
import { LEFT_WINDOW_CELLS } from '../data/scenery';
import { DEFAULT_SURFACES, normalizeSurfaces, type RoomSurfaces } from '../data/roomSurfaces';
import { isBookshelfStyleId, type BookshelfStyleId } from '../data/bookshelfStyles';
import { STARTER_ROOM } from '../data/starterRoom';
import { localDateKey, localMonthKey } from '../lib/calendarTexture';
import {
  getFootprint,
  isInsideRoom,
  normalizeRotation,
  overlaps,
  snapPlacementToGrid,
  type GridPlacement,
  type Rotation,
} from '../utils/grid';

export type LightTheme = 'dia' | 'tarde' | 'noche';
export type Mode = 'habitacion' | 'editar';
export type FocusMode = 'none' | 'biblioteca' | 'calendario' | 'libro';

export type PlacedFurniture = {
  id: string;
  type: CatalogItem['id'];
  x: number;
  z: number;
  rotation: Rotation;
  colorVariant?: string;
  bookshelfStyle?: BookshelfStyleId;
  bookshelfColor?: string;
  parentId?: string;
  surfaceOffsetX?: number;
  surfaceOffsetZ?: number;
};

type RoomState = {
  items: PlacedFurniture[];
  mode: Mode;
  focusMode: FocusMode;
  focusedBookId: string | null;
  calendarCursor: string; // YYYY-MM-DD (selectedDate)
  calendarViewMonth: string; // YYYY-MM
  calendarView: 'month' | 'day';
  calendarHoveredDate: string | null;
  calendarDayMode: 'quick' | 'plan';
  lightTheme: LightTheme;
  surfaces: RoomSurfaces;
  selectedId: string | null;
  activeCatalogId: CatalogItem['id'] | null;
  movingItemId: string | null;
  menuHand: 'right' | 'left';
  ghost: {
    type: CatalogItem['id'];
    x: number;
    z: number;
    rotation: Rotation;
    valid: boolean;
    source: 'catalog' | 'move';
    movingId?: string;
    parentId?: string;
    surfaceOffsetX?: number;
    surfaceOffsetZ?: number;
    colorVariant?: string;
  } | null;
  setMode: (mode: Mode) => void;
  setFocusMode: (mode: FocusMode) => void;
  setFocusedBookId: (id: string | null) => void;
  setCalendarCursor: (date: string) => void;
  setCalendarViewMonth: (month: string) => void;
  setCalendarView: (view: 'month' | 'day') => void;
  setCalendarHoveredDate: (date: string | null) => void;
  setCalendarDayMode: (mode: 'quick' | 'plan') => void;
  setLightTheme: (theme: LightTheme) => void;
  setSurfaces: (patch: Partial<RoomSurfaces>) => void;
  setMenuHand: (hand: 'right' | 'left') => void;
  selectItem: (id: string | null) => void;
  pickCatalogItem: (type: CatalogItem['id'], colorVariant?: string) => void;
  cancelPlacement: () => void;
  updateGhostFromPoint: (pointX: number, pointZ: number) => void;
  rotateGhost: () => void;
  confirmPlacement: () => void;
  startMoveSelected: () => void;
  rotateSelected: () => void;
  removeSelected: () => void;
  setSelectedColor: (variant: string) => void;
  setBookshelfStyle: (styleId: BookshelfStyleId, color?: string) => void;
  resetRoom: () => void;
};

const STORAGE_KEY = 'mi-oficina-3d-v2';

type PersistedState = {
  items: PlacedFurniture[];
  lightTheme: LightTheme;
  menuHand?: 'right' | 'left';
  surfaces?: RoomSurfaces;
};

function isCatalogId(value: unknown): value is CatalogItem['id'] {
  return typeof value === 'string' && value in CATALOG_BY_ID;
}

function isRotation(value: unknown): value is Rotation {
  return value === 0 || value === 90 || value === 180 || value === 270;
}

function isValidPlacedFurniture(value: unknown): value is PlacedFurniture {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    isCatalogId(v.type) &&
    typeof v.x === 'number' &&
    typeof v.z === 'number' &&
    isRotation(v.rotation)
  );
}

function loadPersistedState(): PersistedState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!Array.isArray(parsed.items) || !parsed.items.every(isValidPlacedFurniture)) return null;
    const lightTheme: LightTheme =
      parsed.lightTheme === 'tarde' || parsed.lightTheme === 'noche' ? parsed.lightTheme : 'dia';
    const menuHand = parsed.menuHand === 'left' ? 'left' : 'right';
    return {
      items: parsed.items,
      lightTheme,
      menuHand,
      surfaces: normalizeSurfaces(parsed.surfaces ?? {}),
    };
  } catch {
    return null;
  }
}

function persistState(state: Pick<RoomState, 'items' | 'lightTheme' | 'menuHand' | 'surfaces'>) {
  if (typeof window === 'undefined') return;
  const payload: PersistedState = {
    items: state.items,
    lightTheme: state.lightTheme,
    menuHand: state.menuHand,
    surfaces: normalizeSurfaces(state.surfaces),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function makeId(type: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${type}-${Math.random().toString(36).slice(2, 10)}`;
}

function primaryBookshelfStyle(items: PlacedFurniture[]): BookshelfStyleId | null {
  const found = items.find((i) => i.type === 'biblioteca' && isBookshelfStyleId(i.bookshelfStyle));
  return found?.bookshelfStyle ?? null;
}

async function syncRoomItemsToCloud(
  items: PlacedFurniture[],
  theme: LightTheme,
  surfaces: RoomSurfaces,
): Promise<void> {
  try {
    const sb = getSupabase();
    const uid = await getCurrentUserId();
    if (!sb || !uid) return;
    const { data: rooms } = await sb.from('rooms').select('id').eq('user_id', uid).order('created_at', { ascending: true }).limit(1);
    let roomId = (rooms?.[0] as { id: string } | undefined)?.id;
    if (!roomId) {
      const { data: created } = await sb.from('rooms').insert({ user_id: uid, name: 'Mi oficina', theme }).select('id').single();
      roomId = (created as { id: string } | null)?.id;
    }
    if (!roomId) return;
    await sb.from('rooms').update({
      theme,
      floor_style: surfaces.floorStyle,
      floor_color: surfaces.floorColor,
      wall_target: surfaces.wallTarget,
      wall_style: surfaces.wallStyle,
      wall_color: surfaces.wallColor,
      left_wall_style: surfaces.leftWall.style,
      left_wall_color: surfaces.leftWall.color,
      back_wall_style: surfaces.backWall.style,
      back_wall_color: surfaces.backWall.color,
      curtain_color: surfaces.curtainColor,
      window_frame: surfaces.windowFrame,
      bookshelf_style: primaryBookshelfStyle(items),
      updated_at: new Date().toISOString(),
    }).eq('id', roomId).eq('user_id', uid);
    await sb.from('room_items').delete().eq('user_id', uid).eq('room_id', roomId);
    if (items.length === 0) return;
    const payload = items.map((i) => ({
      room_id: roomId,
      user_id: uid,
      catalog_id: i.type,
      type: i.type,
      x: i.x,
      z: i.z,
      rotation: i.rotation,
      color_variant: i.colorVariant ?? null,
      bookshelf_style: i.type === 'biblioteca' ? (i.bookshelfStyle ?? null) : null,
      parent_item_id: null as string | null,
      surface_offset_x: i.surfaceOffsetX ?? null,
      surface_offset_z: i.surfaceOffsetZ ?? null,
    }));
    const { data: inserted, error } = await sb.from('room_items').insert(payload).select('id');
    if (error || !inserted || inserted.length !== items.length) return;
    const idMap = new Map();
    items.forEach((it, idx) => { const row = inserted[idx]; if (row && row.id) idMap.set(it.id, row.id); });
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      if (!it.parentId) continue;
      const dbId = inserted[idx] && inserted[idx].id;
      const parentDbId = idMap.get(it.parentId);
      if (dbId && parentDbId) await sb.from('room_items').update({ parent_item_id: parentDbId }).eq('id', dbId).eq('user_id', uid);
    }
  } catch {
    // local/offline fallback
  }
}

function cloneStarter(): PlacedFurniture[] {
  return STARTER_ROOM.map((item) => ({ ...item }));
}

function isWallRotationValid(type: CatalogItem['id'], rotation: Rotation): boolean {
  if (CATALOG_BY_ID[type].capa !== 'wall') return true;
  return rotation === 0 || rotation === 270;
}

function isOverLeftWindow(type: CatalogItem['id'], rotation: Rotation, footprint: ReturnType<typeof getFootprint>): boolean {
  return (
    CATALOG_BY_ID[type].capa === 'wall' &&
    rotation === 270 &&
    footprint.minZ < LEFT_WINDOW_CELLS.maxZ &&
    footprint.maxZ > LEFT_WINDOW_CELLS.minZ
  );
}

function blocksFloor(a: CatalogItem['capa'], b: CatalogItem['capa']): boolean {
  // rug no bloquea floor/surface; wall no bloquea floor; surface se posiciona por parent y no ocupa celda.
  if (a === 'surface' || b === 'surface') return false;
  if (a === 'wall' || b === 'wall') return false;
  if (a === 'rug' || b === 'rug') return false;
  return true;
}

function canPlace(
  items: PlacedFurniture[],
  candidate: { type: CatalogItem['id']; x: number; z: number; rotation: Rotation; parentId?: string },
  ignoreId?: string,
): boolean {
  const itemDef = CATALOG_BY_ID[candidate.type];
  if (itemDef.capa === 'surface') {
    if (!candidate.parentId) return false;
    const host = items.find((i) => i.id === candidate.parentId);
    if (!host) return false;
    const hostDef = CATALOG_BY_ID[host.type];
    return !!hostDef.surfaceHost;
  }
  const footprint = getFootprint(itemDef, candidate);
  if (!isInsideRoom(footprint)) return false;
  if (!isWallRotationValid(candidate.type, candidate.rotation)) return false;
  if (isOverLeftWindow(candidate.type, candidate.rotation, footprint)) return false;

  for (const other of items) {
    if (ignoreId && other.id === ignoreId) continue;
    const otherDef = CATALOG_BY_ID[other.type];
    if (!blocksFloor(itemDef.capa, otherDef.capa)) continue;
    const otherFoot = getFootprint(otherDef, other);
    if (overlaps(footprint, otherFoot)) return false;
  }
  return true;
}

export function validateAllItems(items: PlacedFurniture[]): boolean {
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    const defA = CATALOG_BY_ID[a.type];
    if (defA.capa === 'surface') {
      if (!a.parentId || !items.some((p) => p.id === a.parentId && CATALOG_BY_ID[p.type].surfaceHost)) return false;
      continue;
    }
    const footA = getFootprint(defA, a);
    if (!isInsideRoom(footA)) return false;
    if (!isWallRotationValid(a.type, a.rotation)) return false;
    if (isOverLeftWindow(a.type, a.rotation, footA)) return false;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const defB = CATALOG_BY_ID[b.type];
      if (!blocksFloor(defA.capa, defB.capa)) continue;
      const footB = getFootprint(defB, b);
      if (overlaps(footA, footB)) return false;
    }
  }
  return true;
}

function findSurfaceHost(items: PlacedFurniture[], pointX: number, pointZ: number) {
  const hosts = items.filter((i) => CATALOG_BY_ID[i.type].surfaceHost);
  for (const host of hosts) {
    const def = CATALOG_BY_ID[host.type];
    const foot = getFootprint(def, host);
    const minX = -2.5 + foot.minX * 0.5;
    const maxX = -2.5 + foot.maxX * 0.5;
    const minZ = -2.5 + foot.minZ * 0.5;
    const maxZ = -2.5 + foot.maxZ * 0.5;
    if (pointX >= minX && pointX <= maxX && pointZ >= minZ && pointZ <= maxZ) {
      const localX = pointX - (minX + maxX) / 2;
      const localZ = pointZ - (minZ + maxZ) / 2;
      const angle = (host.rotation * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return {
        host,
        offsetX: localX * cos - localZ * sin,
        offsetZ: localX * sin + localZ * cos,
      };
    }
  }
  return null;
}

const persisted = loadPersistedState();
const initialItems = persisted && validateAllItems(persisted.items) ? persisted.items : cloneStarter();
const initialTheme: LightTheme = persisted?.lightTheme ?? 'dia';
const initialSurfaces: RoomSurfaces = persisted?.surfaces ?? DEFAULT_SURFACES;
const initialHand: 'right' | 'left' = persisted?.menuHand ?? 'right';

export const useRoomStore = create<RoomState>((set, get) => ({
  items: initialItems,
  mode: 'habitacion',
  focusMode: 'none',
  focusedBookId: null,
  calendarCursor: localDateKey(),
  calendarViewMonth: localMonthKey(),
  calendarView: 'month',
  calendarHoveredDate: null,
  calendarDayMode: 'quick',
  lightTheme: initialTheme,
  surfaces: initialSurfaces,
  selectedId: null,
  activeCatalogId: null,
  movingItemId: null,
  menuHand: initialHand,
  ghost: null,

  setMode: (mode) => {
    set(() => {
      if (mode === 'habitacion') {
        return { mode, selectedId: null, activeCatalogId: null, movingItemId: null, ghost: null };
      }
      return { mode, focusMode: 'none' };
    });
  },

  setFocusMode: (focusMode) => {
    const today = localDateKey();
    set({
      focusMode,
      selectedId: null,
      activeCatalogId: null,
      movingItemId: null,
      ghost: null,
      focusedBookId: focusMode === 'libro' ? get().focusedBookId : null,
      calendarView: focusMode === 'calendario' ? get().calendarView : 'month',
      calendarCursor: focusMode === 'calendario' ? get().calendarCursor : today,
      calendarViewMonth: focusMode === 'calendario' ? get().calendarViewMonth : today.slice(0,7),
    });
    if (focusMode !== 'none') set({ mode: 'habitacion' });
  },
  setFocusedBookId: (focusedBookId) => set({ focusedBookId, focusMode: focusedBookId ? 'libro' : 'biblioteca' }),
  setCalendarCursor: (calendarCursor) => set({ calendarCursor, calendarViewMonth: calendarCursor.slice(0,7) }),
  setCalendarViewMonth: (calendarViewMonth) => set({ calendarViewMonth }),
  setCalendarView: (calendarView) => set({ calendarView }),
  setCalendarHoveredDate: (calendarHoveredDate) => set({ calendarHoveredDate }),
  setCalendarDayMode: (calendarDayMode) => set({ calendarDayMode }),
  setLightTheme: (lightTheme) => {
    set({ lightTheme });
    const { items, menuHand, surfaces } = get();
    persistState({ items, lightTheme, menuHand, surfaces });
    void syncRoomItemsToCloud(items, lightTheme, surfaces);
  },
  setSurfaces: (patch) => {
    const { items, lightTheme, menuHand } = get();
    const surfaces = normalizeSurfaces({ ...get().surfaces, ...patch });
    set({ surfaces });
    persistState({ items, lightTheme, menuHand, surfaces });
    void syncRoomItemsToCloud(items, lightTheme, surfaces);
  },
  setMenuHand: (menuHand) => {
    set({ menuHand });
    const { items, lightTheme, surfaces } = get();
    persistState({ items, lightTheme, menuHand, surfaces });
  },

  selectItem: (id) => {
    const { mode, movingItemId, activeCatalogId } = get();
    if (mode !== 'editar') return;
    if (activeCatalogId || movingItemId) return;
    set({ selectedId: id });
  },

  pickCatalogItem: (type, colorVariant) => {
    const { mode } = get();
    if (mode !== 'editar') return;
    const def = CATALOG_BY_ID[type];
    set({
      activeCatalogId: type,
      selectedId: null,
      movingItemId: null,
      ghost: { type, x: 0, z: 0, rotation: 0, valid: false, source: 'catalog', colorVariant: colorVariant ?? def.defaultColor },
    });
  },

  cancelPlacement: () => set({ activeCatalogId: null, movingItemId: null, ghost: null }),

  updateGhostFromPoint: (pointX, pointZ) => {
    const { ghost, items, activeCatalogId, movingItemId } = get();
    const type = activeCatalogId ?? (movingItemId ? items.find((i) => i.id === movingItemId)?.type : null);
    if (!type) return;
    const def = CATALOG_BY_ID[type];
    const rotation = ghost?.rotation ?? 0;
    if (def.capa === 'surface') {
      const host = findSurfaceHost(items.filter((i) => i.id !== movingItemId), pointX, pointZ);
      const valid = !!host;
      set({
        ghost: {
          type,
          x: 0,
          z: 0,
          rotation,
          valid,
          source: movingItemId ? 'move' : 'catalog',
          movingId: movingItemId ?? undefined,
          parentId: host?.host.id,
          surfaceOffsetX: host?.offsetX ?? 0,
          surfaceOffsetZ: host?.offsetZ ?? 0,
          colorVariant: ghost?.colorVariant ?? (movingItemId ? items.find((i) => i.id === movingItemId)?.colorVariant : def.defaultColor),
        },
      });
      return;
    }
    const snapped = snapPlacementToGrid(pointX, pointZ, def, rotation);
    const valid = canPlace(items, snapped, movingItemId ?? undefined);
    set({
      ghost: {
        type,
        x: snapped.x,
        z: snapped.z,
        rotation,
        valid,
        source: movingItemId ? 'move' : 'catalog',
        movingId: movingItemId ?? undefined,
        colorVariant: ghost?.colorVariant ?? (movingItemId ? items.find((i) => i.id === movingItemId)?.colorVariant : def.defaultColor),
      },
    });
  },

  rotateGhost: () => {
    const { ghost, items, movingItemId } = get();
    if (!ghost) return;
    const rotation = normalizeRotation(ghost.rotation + 90);
    const itemDef = CATALOG_BY_ID[ghost.type];
    if (itemDef.capa === 'surface') {
      set({ ghost: { ...ghost, rotation, valid: !!ghost.parentId } });
      return;
    }
    const snapped: GridPlacement = { type: ghost.type, x: ghost.x, z: ghost.z, rotation };
    const footprint = getFootprint(itemDef, snapped);
    if (footprint.maxX > 10) snapped.x = Math.max(0, snapped.x - (footprint.maxX - 10));
    if (footprint.maxZ > 10) snapped.z = Math.max(0, snapped.z - (footprint.maxZ - 10));
    const valid = canPlace(items, snapped, movingItemId ?? undefined);
    set({ ghost: { ...ghost, ...snapped, rotation, valid } });
  },

  confirmPlacement: () => {
    const { ghost, items, activeCatalogId, movingItemId, lightTheme, menuHand } = get();
    if (!ghost || !ghost.valid) return;

    if (movingItemId) {
      const nextItems = items.map((item) =>
        item.id === movingItemId
          ? {
              ...item,
              x: ghost.x,
              z: ghost.z,
              rotation: ghost.rotation,
              parentId: ghost.parentId,
              surfaceOffsetX: ghost.surfaceOffsetX,
              surfaceOffsetZ: ghost.surfaceOffsetZ,
            }
          : item,
      );
      set({ items: nextItems, movingItemId: null, ghost: null, selectedId: movingItemId, activeCatalogId: null });
      persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
      void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
      return;
    }

    if (activeCatalogId) {
      const def = CATALOG_BY_ID[activeCatalogId];
      const newItem: PlacedFurniture = {
        id: makeId(activeCatalogId),
        type: activeCatalogId,
        x: ghost.x,
        z: ghost.z,
        rotation: ghost.rotation,
        colorVariant: ghost.colorVariant ?? def.defaultColor,
        parentId: ghost.parentId,
        surfaceOffsetX: ghost.surfaceOffsetX,
        surfaceOffsetZ: ghost.surfaceOffsetZ,
      };
      const nextItems = [...items, newItem];
      set({
        items: nextItems,
        ghost: { ...ghost, valid: canPlace(nextItems, { ...ghost, type: activeCatalogId }) },
        selectedId: null,
      });
      persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
      void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
    }
  },

  startMoveSelected: () => {
    const { selectedId, items, mode } = get();
    if (mode !== 'editar' || !selectedId) return;
    const item = items.find((i) => i.id === selectedId);
    if (!item) return;
    set({
      movingItemId: selectedId,
      activeCatalogId: null,
      ghost: {
        type: item.type,
        x: item.x,
        z: item.z,
        rotation: item.rotation,
        valid: true,
        source: 'move',
        movingId: selectedId,
        parentId: item.parentId,
        surfaceOffsetX: item.surfaceOffsetX,
        surfaceOffsetZ: item.surfaceOffsetZ,
      },
    });
  },

  rotateSelected: () => {
    const { selectedId, items, mode, lightTheme, menuHand } = get();
    if (mode !== 'editar' || !selectedId) return;
    const item = items.find((i) => i.id === selectedId);
    if (!item) return;
    const nextRotation = normalizeRotation(item.rotation + 90);
    const candidate = { ...item, rotation: nextRotation };
    const def = CATALOG_BY_ID[item.type];
    if (def.capa !== 'surface') {
      const foot = getFootprint(def, candidate);
      if (foot.maxX > 10) candidate.x = Math.max(0, candidate.x - (foot.maxX - 10));
      if (foot.maxZ > 10) candidate.z = Math.max(0, candidate.z - (foot.maxZ - 10));
      if (!canPlace(items, candidate, item.id)) return;
    }
    const nextItems = items.map((i) => (i.id === item.id ? candidate : i));
    set({ items: nextItems });
    persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
    void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
  },

  removeSelected: () => {
    const { selectedId, items, lightTheme, menuHand } = get();
    if (!selectedId) return;
    const nextItems = items.filter((i) => i.id !== selectedId && i.parentId !== selectedId);
    set({ items: nextItems, selectedId: null, movingItemId: null, ghost: null });
    persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
    void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
  },

  setSelectedColor: (variant) => {
    const { selectedId, items, lightTheme, menuHand } = get();
    if (!selectedId) return;
    const nextItems = items.map((i) => (i.id === selectedId ? { ...i, colorVariant: variant } : i));
    set({ items: nextItems });
    persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
    void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
  },

  setBookshelfStyle: (styleId, color) => {
    if (!isBookshelfStyleId(styleId)) return;
    const { items, lightTheme, menuHand } = get();
    const nextItems = items.map((i) =>
      i.type === 'biblioteca'
        ? { ...i, bookshelfStyle: styleId, bookshelfColor: color ?? i.bookshelfColor, colorVariant: color ?? i.colorVariant }
        : i,
    );
    set({ items: nextItems });
    persistState({ items: nextItems, lightTheme, menuHand, surfaces: get().surfaces });
    void syncRoomItemsToCloud(nextItems, lightTheme, get().surfaces);
  },

  resetRoom: () => {
    const fresh = cloneStarter();
    const theme = get().lightTheme;
    set({
      items: fresh,
      selectedId: null,
      activeCatalogId: null,
      movingItemId: null,
      ghost: null,
      mode: 'habitacion',
      focusMode: 'none',
    });
    persistState({ items: fresh, lightTheme: theme, menuHand: get().menuHand, surfaces: get().surfaces });
    void syncRoomItemsToCloud(fresh, theme, get().surfaces);
  },
}));

export function getThemeBackground(theme: LightTheme): string {
  switch (theme) {
    case 'tarde':
      return '#F2C6A8';
    case 'noche':
      return '#1E2740';
    case 'dia':
    default:
      return '#82DBD0';
  }
}

export function getThemeLabel(theme: LightTheme): string {
  switch (theme) {
    case 'tarde':
      return 'Tarde cálida';
    case 'noche':
      return 'Noche';
    case 'dia':
    default:
      return 'Día suave';
  }
}





