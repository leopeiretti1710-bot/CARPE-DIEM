import type { PlacedFurniture } from '../store/useRoomStore';

// Una biblioteca en el piso y un calendario colgado en un tramo libre de la pared izquierda.
// rotation 270 => la cara frontal local (+Z) mira hacia +X, es decir, hacia el interior.
export const STARTER_ROOM: PlacedFurniture[] = [
  { id: 'inicio-biblioteca', type: 'biblioteca', x: 3, z: 1, rotation: 0 },
  { id: 'inicio-calendario', type: 'calendario', x: 1, z: 1, rotation: 270 },
];
