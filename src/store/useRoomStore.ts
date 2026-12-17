import { create } from 'zustand';
import { CATALOG_BY_ID, type CatalogItem } from '../data/catalog';
import { LEFT_WINDOW_CELLS } from '../data/scenery';
import { STARTER_ROOM } from '../data/starterRoom';
import {
  getFootprint,
  isInsideRoom,
  normalizeRotation,
  overlaps,
  snapPlacementToGrid,
  type GridPlacement,
  type Rotation,
} from '../utils/grid';

/** El calendario sólo puede colgarse en las paredes trasera (+Z) o izquierda (+X). */
function isWallRotationValid(type: CatalogItem['id'], rotation: Rotation): boolean {
  if (type !== 'calendario') return true;
  return rotation === 0 || rotation === 270;
}

/** Evita que el calendario se cuele encima de la ventana fija de la pared izquierda. */
function isOverLeftWindow(type: CatalogItem['id'], rotation: Rotation, footprint: ReturnType<typeof getFootprint>): boolean {
  return (
    type === 'calendario' &&
    rotation === 270 &&
    footprint.minZ < LEFT_WINDOW_CELLS.maxZ &&
    footprint.maxZ > LEFT_WINDOW_CELLS.minZ
  );
}

export type LightTheme = 'dia' | 'tarde' | 'noche';
export type Mode = 'habitacion' | 'editar';

export type PlacedFurniture = {
  id: string;
  type: CatalogItem['id'];
  x: number;
  z: number;
  rotation: Rotation;
};

type RoomState = {
  items: PlacedFurniture[];
  mode: Mode;
  lightTheme: LightTheme;
  selectedId: string | null;
  activeCatalogId: CatalogItem['id'] | null;
  movingItemId: string | null;
  // ghost (para catálogo o para mover)
  ghost: {
    type: CatalogItem['id'];
    x: number;
    z: number;
    rotation: Rotation;
    valid: boolean;
    source: 'catalog' | 'move';
    movingId?: string;
  } | null;
  setMode: (mode: Mode) => void;
  setLightTheme: (theme: LightTheme) => void;
  selectItem: (id: string | null) => void;
  pickCatalogItem: (type: CatalogItem['id']) => void;
  cancelPlacement: () => void;
  updateGhostFromPoint: (pointX: number, pointZ: number) => void;
  rotateGhost: () => void;
  confirmPlacement: () => void;
  startMoveSelected: () => void;
  rotateSelected: () => void;
  removeSelected: () => void;
  resetRoom: () => void;
};

const STORAGE_KEY = 'mi-oficina-3d-v1';

type PersistedState = {
  items: PlacedFurniture[];
  lightTheme: LightTheme;
};

function isCatalogId(value: unknown): value is CatalogItem['id'] {
  return value === 'biblioteca' || value === 'calendario';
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
    return { items: parsed.items, lightTheme };
  } catch {
    return null;
  }
}

function persistState(state: Pick<RoomState, 'items' | 'lightTheme'>) {
  if (typeof window === 'undefined') return;
  const payload: PersistedState = { items: state.items, lightTheme: state.lightTheme };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function makeId(type: string): string {
  return `${type}-${Math.random().toString(36).slice(2, 9)}`;
}

function cloneStarter(): PlacedFurniture[] {
  return STARTER_ROOM.map((item) => ({ ...item }));
}

function canPlace(
  items: PlacedFurniture[],
  candidate: { type: CatalogItem['id']; x: number; z: number; rotation: Rotation },
  ignoreId?: string,
): boolean {
  const itemDef = CATALOG_BY_ID[candidate.type];
  const footprint = getFootprint(itemDef, candidate);
  if (!isInsideRoom(footprint)) return false;
  if (!isWallRotationValid(candidate.type, candidate.rotation)) return false;
  if (isOverLeftWindow(candidate.type, candidate.rotation, footprint)) return false;

  for (const other of items) {
    if (ignoreId && other.id === ignoreId) continue;
    const otherDef = CATALOG_BY_ID[other.type];
    // La capa 'wall' (calendario) no bloquea a los muebles 'floor' (biblioteca).
    if (itemDef.capa === 'wall' || otherDef.capa === 'wall') continue;
    const otherFoot = getFootprint(otherDef, other);
    if (overlaps(footprint, otherFoot)) return false;
  }
  return true;
}

export function validateAllItems(items: PlacedFurniture[]): boolean {
  // Verifica que todos los items estén dentro y que no haya colisiones entre muebles de piso
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    const defA = CATALOG_BY_ID[a.type];
    const footA = getFootprint(defA, a);
    if (!isInsideRoom(footA)) return false;
    if (!isWallRotationValid(a.type, a.rotation)) return false;
    if (isOverLeftWindow(a.type, a.rotation, footA)) return false;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const defB = CATALOG_BY_ID[b.type];
      if (defA.capa === 'wall' || defB.capa === 'wall') continue;
      const footB = getFootprint(defB, b);
      if (overlaps(footA, footB)) return false;
    }
  }
  return true;
}

const persisted = loadPersistedState();
const initialItems = persisted && validateAllItems(persisted.items) ? persisted.items : cloneStarter();
const initialTheme: LightTheme = persisted?.lightTheme ?? 'dia';

export const useRoomStore = create<RoomState>((set, get) => ({
  items: initialItems,
  mode: 'habitacion',
  lightTheme: initialTheme,
  selectedId: null,
  activeCatalogId: null,
  movingItemId: null,
  ghost: null,

  setMode: (mode) => {
    set(() => {
      if (mode === 'habitacion') {
        return {
          mode,
          selectedId: null,
          activeCatalogId: null,
          movingItemId: null,
          ghost: null,
        };
      }
      return { mode };
    });
  },

  setLightTheme: (lightTheme) => {
    set({ lightTheme });
    persistState({ items: get().items, lightTheme });
  },

  selectItem: (id) => {
    const { mode, movingItemId, activeCatalogId } = get();
    if (mode !== 'editar') return;
    // Si estamos colocando desde catálogo o moviendo, no cambiar selección arbitrariamente
    if (activeCatalogId || movingItemId) return;
    set({ selectedId: id });
  },

  pickCatalogItem: (type) => {
    const { mode } = get();
    if (mode !== 'editar') return;
    set({
      activeCatalogId: type,
      selectedId: null,
      movingItemId: null,
      ghost: {
        type,
        x: 0,
        z: 0,
        rotation: 0,
        valid: false,
        source: 'catalog',
      },
    });
  },

  cancelPlacement: () => {
    set({ activeCatalogId: null, movingItemId: null, ghost: null });
  },

  updateGhostFromPoint: (pointX, pointZ) => {
    const { ghost, items, activeCatalogId, movingItemId } = get();
    const type = activeCatalogId ?? (movingItemId ? items.find((i) => i.id === movingItemId)?.type : null);
    if (!type) return;
    const rotation = ghost?.rotation ?? 0;
    const itemDef = CATALOG_BY_ID[type];
    const snapped = snapPlacementToGrid(pointX, pointZ, itemDef, rotation);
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
      },
    });
  },

  rotateGhost: () => {
    const { ghost, items, movingItemId } = get();
    if (!ghost) return;
    const rotation = normalizeRotation(ghost.rotation + 90);
    const itemDef = CATALOG_BY_ID[ghost.type];
    const snapped: GridPlacement = { type: ghost.type, x: ghost.x, z: ghost.z, rotation };
    // Ajustar dentro de la habitación si la rotación lo saca
    const footprint = getFootprint(itemDef, snapped);
    if (footprint.maxX > 10) snapped.x = Math.max(0, snapped.x - (footprint.maxX - 10));
    if (footprint.maxZ > 10) snapped.z = Math.max(0, snapped.z - (footprint.maxZ - 10));
    const valid = canPlace(items, snapped, movingItemId ?? undefined);
    set({ ghost: { ...ghost, ...snapped, rotation, valid } });
  },

  confirmPlacement: () => {
    const { ghost, items, activeCatalogId, movingItemId, lightTheme } = get();
    if (!ghost || !ghost.valid) return;

    if (movingItemId) {
      const nextItems = items.map((item) =>
        item.id === movingItemId
          ? { ...item, x: ghost.x, z: ghost.z, rotation: ghost.rotation }
          : item,
      );
      set({
        items: nextItems,
        movingItemId: null,
        ghost: null,
        selectedId: movingItemId,
        activeCatalogId: null,
      });
      persistState({ items: nextItems, lightTheme });
      return;
    }

    if (activeCatalogId) {
      const newItem: PlacedFurniture = {
        id: makeId(activeCatalogId),
        type: activeCatalogId,
        x: ghost.x,
        z: ghost.z,
        rotation: ghost.rotation,
      };
      const nextItems = [...items, newItem];
      set({
        items: nextItems,
        // mantenemos el catálogo activo para colocar varios seguidos
        ghost: { ...ghost, valid: canPlace(nextItems, ghost) },
        selectedId: null,
      });
      persistState({ items: nextItems, lightTheme });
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
      },
    });
  },

  rotateSelected: () => {
    const { selectedId, items, mode, lightTheme } = get();
    if (mode !== 'editar' || !selectedId) return;
    const item = items.find((i) => i.id === selectedId);
    if (!item) return;
    const nextRotation = normalizeRotation(item.rotation + 90);
    const candidate = { ...item, rotation: nextRotation };
    // Ajustar dentro si hace falta
    const def = CATALOG_BY_ID[item.type];
    const foot = getFootprint(def, candidate);
    if (foot.maxX > 10) candidate.x = Math.max(0, candidate.x - (foot.maxX - 10));
    if (foot.maxZ > 10) candidate.z = Math.max(0, candidate.z - (foot.maxZ - 10));
    if (!canPlace(items, candidate, item.id)) return;
    const nextItems = items.map((i) => (i.id === item.id ? candidate : i));
    set({ items: nextItems });
    persistState({ items: nextItems, lightTheme });
  },

  removeSelected: () => {
    const { selectedId, items, lightTheme } = get();
    if (!selectedId) return;
    const nextItems = items.filter((i) => i.id !== selectedId);
    set({ items: nextItems, selectedId: null, movingItemId: null, ghost: null });
    persistState({ items: nextItems, lightTheme });
  },

  resetRoom: () => {
    const fresh = cloneStarter();
    set({
      items: fresh,
      selectedId: null,
      activeCatalogId: null,
      movingItemId: null,
      ghost: null,
      mode: 'habitacion',
    });
    persistState({ items: fresh, lightTheme: get().lightTheme });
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
