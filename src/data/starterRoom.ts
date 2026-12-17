import type { PlacedFurniture } from '../store/useRoomStore';

// Distribución inicial: biblioteca al fondo y calendario en la pared izquierda.
export const STARTER_ROOM: PlacedFurniture[] = [
  { id: 'inicio-biblioteca', type: 'biblioteca', x: 3, z: 1, rotation: 0 },
  { id: 'inicio-calendario', type: 'calendario', x: 1, z: 1, rotation: 90 },
];
