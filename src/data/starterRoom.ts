import type { PlacedFurniture } from '../store/useRoomStore';

// Habitación inicial: una sola Biblioteca 3D + un Calendario mensual.
// La ventana fija con cortinas vive en CutawayRoom.tsx.
export const STARTER_ROOM: PlacedFurniture[] = [
  { id: 'inicio-biblioteca', type: 'biblioteca', x: 3, z: 0, rotation: 0 },
  { id: 'inicio-calendario', type: 'calendario', x: 1, z: 1, rotation: 270 },
];
