export type FurnitureLayer = 'floor' | 'rug';

export type CatalogItem = {
  id: 'escritorio' | 'silla' | 'alfombra';
  nombre: string;
  capa: FurnitureLayer;
  ancho: number; // celdas (eje X local, antes de rotación)
  profundidad: number; // celdas (eje Z local, antes de rotación)
  precio: number;
  descripcion: string;
};

export const CATALOG: CatalogItem[] = [
  {
    id: 'escritorio',
    nombre: 'Escritorio moderno',
    capa: 'floor',
    ancho: 3,
    profundidad: 2,
    precio: 0,
    descripcion: 'Mesa de trabajo de madera miel con patas limpias.',
  },
  {
    id: 'silla',
    nombre: 'Silla de escritorio',
    capa: 'floor',
    ancho: 1,
    profundidad: 1,
    precio: 0,
    descripcion: 'Silla cómoda en tono gris claro.',
  },
  {
    id: 'alfombra',
    nombre: 'Alfombra rectangular',
    capa: 'rug',
    ancho: 4,
    profundidad: 3,
    precio: 0,
    descripcion: 'Alfombra crema suave con borde sutil.',
  },
];

export const CATALOG_BY_ID: Record<CatalogItem['id'], CatalogItem> = {
  escritorio: CATALOG[0],
  silla: CATALOG[1],
  alfombra: CATALOG[2],
};
