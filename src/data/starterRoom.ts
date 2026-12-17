import type { PlacedFurniture } from '../store/useRoomStore';

// Distribución inicial: los muebles no se solapan y respetan la grilla 10x10.
// Coordenadas en celdas (0..9) representan la esquina mínima (noroeste) del footprint
// antes de aplicar rotación. La rotación se maneja en utils/grid.
export const STARTER_ROOM: PlacedFurniture[] = [
  {
    id: 'inicio-escritorio',
    type: 'escritorio',
    x: 3,
    z: 1,
    rotation: 0,
  },
  {
    id: 'inicio-silla',
    type: 'silla',
    x: 4,
    z: 3,
    rotation: 0,
  },
  {
    id: 'inicio-alfombra',
    type: 'alfombra',
    x: 3,
    z: 5,
    rotation: 0,
  },
];
