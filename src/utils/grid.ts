import type { CatalogItem } from '../data/catalog';

export const GRID_SIZE = 10;
export const CELL_SIZE = 0.5;
export const ROOM_SIZE = GRID_SIZE * CELL_SIZE; // 5.0
export const HALF_ROOM = ROOM_SIZE / 2; // 2.5

export type Rotation = 0 | 90 | 180 | 270;

export type GridPlacement = {
  type: CatalogItem['id'];
  x: number; // celda 0..9 (esquina mínima)
  z: number; // celda 0..9 (esquina mínima)
  rotation: Rotation;
};

export type Footprint = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
};

export function normalizeRotation(value: number): Rotation {
  const normalized = ((value % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) return normalized;
  return 0;
}

export function rotateFootprint(
  ancho: number,
  profundidad: number,
  rotation: Rotation,
): { width: number; depth: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: profundidad, depth: ancho };
  }
  return { width: ancho, depth: profundidad };
}

export function getFootprint(item: CatalogItem, placement: GridPlacement): Footprint {
  const { width, depth } = rotateFootprint(item.ancho, item.profundidad, placement.rotation);
  return {
    minX: placement.x,
    maxX: placement.x + width,
    minZ: placement.z,
    maxZ: placement.z + depth,
    width,
    depth,
  };
}

export function isInsideRoom(footprint: Footprint): boolean {
  return (
    footprint.minX >= 0 &&
    footprint.minZ >= 0 &&
    footprint.maxX <= GRID_SIZE &&
    footprint.maxZ <= GRID_SIZE
  );
}

export function overlaps(a: Footprint, b: Footprint): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

export function cellToWorldCenter(cellX: number, cellZ: number, width: number, depth: number): [number, number, number] {
  const x = -HALF_ROOM + (cellX + width / 2) * CELL_SIZE;
  const z = -HALF_ROOM + (cellZ + depth / 2) * CELL_SIZE;
  return [x, 0, z];
}

// Altura de cultivo del calendario: el centro queda a la altura de los ojos.
export const WALL_MOUNT_Y = 1.02;

/**
 * Los muebles de pared no se colocan en el centro de la celda: se pegan a la
 * superficie interior y se elevan. Los de piso mantienen el centro de celda.
 */
export function getPlacementWorldPosition(placement: GridPlacement, item: CatalogItem): [number, number, number] {
  const { width, depth } = rotateFootprint(item.ancho, item.profundidad, placement.rotation);
  const center = cellToWorldCenter(placement.x, placement.z, width, depth);
  if (item.capa !== 'wall') return center;

  const isLeftWall = placement.rotation === 90 || placement.rotation === 270;
  if (isLeftWall) return [-HALF_ROOM + 0.05, WALL_MOUNT_Y, center[2]];
  return [center[0], WALL_MOUNT_Y, -HALF_ROOM + 0.05];
}

export function worldToCell(pointX: number, pointZ: number): { x: number; z: number } {
  const x = Math.floor((pointX + HALF_ROOM) / CELL_SIZE);
  const z = Math.floor((pointZ + HALF_ROOM) / CELL_SIZE);
  return { x, z };
}

export function clampCell(value: number): number {
  return Math.max(0, Math.min(GRID_SIZE - 1, value));
}

export function snapPlacementToGrid(
  pointX: number,
  pointZ: number,
  item: CatalogItem,
  rotation: Rotation,
): GridPlacement {
  const { width, depth } = rotateFootprint(item.ancho, item.profundidad, rotation);
  const rawX = (pointX + HALF_ROOM) / CELL_SIZE - width / 2;
  const rawZ = (pointZ + HALF_ROOM) / CELL_SIZE - depth / 2;
  const x = Math.round(rawX);
  const z = Math.round(rawZ);
  return {
    type: item.id,
    x,
    z,
    rotation,
  };
}

export function formatCellLabel(x: number, z: number): string {
  const col = String.fromCharCode(65 + x);
  return `${col}${z + 1}`;
}
