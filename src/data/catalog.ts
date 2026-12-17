export type FurnitureLayer = 'floor' | 'wall';

export type CatalogItem = {
  id: 'biblioteca' | 'calendario';
  nombre: string;
  capa: FurnitureLayer;
  ancho: number; // celdas (eje X local, antes de rotación)
  profundidad: number; // celdas (eje Z local, antes de rotación)
  descripcion: string;
};

export const CATALOG: CatalogItem[] = [
  {
    id: 'biblioteca',
    nombre: 'Biblioteca 3D',
    capa: 'floor',
    ancho: 4,
    profundidad: 1,
    descripcion: 'Estante con tus libros escaneados y texturas reales.',
  },
  {
    id: 'calendario',
    nombre: 'Calendario mensual',
    capa: 'wall',
    ancho: 3,
    profundidad: 1,
    descripcion: 'Calendario mensual de pared con tus eventos.',
  },
];

export const CATALOG_BY_ID: Record<CatalogItem['id'], CatalogItem> = {
  biblioteca: CATALOG[0],
  calendario: CATALOG[1],
};
