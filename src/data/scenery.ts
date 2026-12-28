// Escenografía fija del diorama. No son muebles del catálogo.
export const WALL_COLORS = {
  back: '#F6E4F8',
  left: '#E5C9EB',
} as const;

// Rango de celdas ocupado por la ventana de la pared izquierda (eje Z local del cuarto).
// Incluye alféizar/cortinas para que ningún mueble se monte sobre la ventana.
export const LEFT_WINDOW_CELLS = {
  minZ: 4,
  maxZ: 10,
} as const;
