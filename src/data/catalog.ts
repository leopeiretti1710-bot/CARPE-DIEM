export type FurnitureLayer = 'floor' | 'wall' | 'rug' | 'surface';
export type FurnitureCategory = 'funcionales' | 'mobiliario' | 'escritorio' | 'pared' | 'decoracion';

export type CatalogItem = {
  id:
    | 'biblioteca' | 'calendario'
    | 'desk' | 'deskCorner'
    | 'chairDesk' | 'chairRounded' | 'chairModernCushion' | 'chairModernFrameCushion'
    | 'bedSingle' | 'bedDouble' | 'bedBunk'
    | 'loungeChair' | 'loungeChairRelax' | 'loungeDesignChair' | 'loungeSofa' | 'loungeSofaLong' | 'loungeSofaOttoman' | 'loungeDesignSofa' | 'benchCushion'
    | 'sideTableDrawers' | 'sideTable' | 'cabinetBedDrawerTable' | 'cabinetTelevision' | 'cabinetTelevisionDoors' | 'tableCoffee' | 'tableCoffeeSquare' | 'tableCoffeeGlass' | 'tableRound'
    | 'laptop' | 'computerScreen' | 'computerKeyboard' | 'computerMouse' | 'televisionModern' | 'radio' | 'speakerSmall'
    | 'lampRoundTable' | 'lampSquareTable' | 'plantSmall1' | 'plantSmall2' | 'plantSmall3' | 'books' | 'bear' | 'cardboardBoxClosed'
    | 'lampWall' | 'coatRack' | 'cuadro' | 'repisa' | 'pizarra_corcho' | 'reloj_pared'
    | 'rugRectangle' | 'rugRounded' | 'rugRound' | 'rugSquare'
    | 'pottedPlant' | 'coatRackStanding' | 'speaker' | 'lampRoundFloor' | 'lampSquareFloor'
    | 'bookcaseOpenLow' | 'bookcaseClosedWide' | 'bookcaseClosedDoors';
  nombre: string;
  categoria: FurnitureCategory;
  capa: FurnitureLayer;
  ancho: number;
  profundidad: number;
  descripcion: string;
  modelPath?: string;
  thumbPath?: string;
  surfaceHost?: boolean;
  interactive?: 'library' | 'calendar';
  colorVariants?: { id: string; label: string; tint: string | null }[];
  defaultColor?: string;
};

const V = {
  natural: [{ id: 'natural', label: 'Natural', tint: null }],
  warm: [
    { id: 'natural', label: 'Natural', tint: null },
    { id: 'crema', label: 'Crema', tint: '#F2E4CF' },
    { id: 'terracota', label: 'Terracota', tint: '#D8A08A' },
    { id: 'salvia', label: 'Salvia', tint: '#BFD2B5' },
  ],
  fabric: [
    { id: 'natural', label: 'Natural', tint: null },
    { id: 'lino', label: 'Lino', tint: '#EFE4D4' },
    { id: 'musgo', label: 'Musgo', tint: '#AFC39F' },
    { id: 'arcilla', label: 'Arcilla', tint: '#D9A992' },
  ],
  rug: [
    { id: 'natural', label: 'Natural', tint: null },
    { id: 'arena', label: 'Arena', tint: '#EBDCC8' },
    { id: 'salvia', label: 'Salvia', tint: '#C7D8C2' },
    { id: 'rosa', label: 'Rosa', tint: '#E8CFCB' },
  ],
};

const m = (id: string) => `/models/furniture/${id}.glb`;
const t = (id: string) => `/thumbs/furniture/${id}.webp`;

export const CATALOG: CatalogItem[] = [
  { id: 'biblioteca', nombre: 'Biblioteca 3D', categoria: 'funcionales', capa: 'floor', ancho: 4, profundidad: 1, descripcion: 'Tus libros escaneados con 6 caras reales.', interactive: 'library', colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'calendario', nombre: 'Calendario mensual', categoria: 'funcionales', capa: 'wall', ancho: 3, profundidad: 1, descripcion: 'Calendario vivo con tus eventos del mes.', interactive: 'calendar', colorVariants: V.warm, defaultColor: 'natural' },

  { id: 'desk', nombre: 'Escritorio', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 2, descripcion: 'Mesa de trabajo amplia.', modelPath: m('desk'), thumbPath: t('desk'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'deskCorner', nombre: 'Escritorio en L', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 3, descripcion: 'Rincón de trabajo con más espacio.', modelPath: m('deskCorner'), thumbPath: t('deskCorner'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'chairDesk', nombre: 'Silla de escritorio', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Silla giratoria para estudiar.', modelPath: m('chairDesk'), thumbPath: t('chairDesk'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'chairRounded', nombre: 'Silla curva', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Silla suave con respaldo redondeado.', modelPath: m('chairRounded'), thumbPath: t('chairRounded'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'chairModernCushion', nombre: 'Silla moderna', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Silla con almohadón.', modelPath: m('chairModernCushion'), thumbPath: t('chairModernCushion'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'chairModernFrameCushion', nombre: 'Silla con marco', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Silla liviana con marco.', modelPath: m('chairModernFrameCushion'), thumbPath: t('chairModernFrameCushion'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'bedSingle', nombre: 'Cama individual', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 4, descripcion: 'Cama simple y acogedora.', modelPath: m('bedSingle'), thumbPath: t('bedSingle'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'bedDouble', nombre: 'Cama doble', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 4, descripcion: 'Cama amplia para descansar.', modelPath: m('bedDouble'), thumbPath: t('bedDouble'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'bedBunk', nombre: 'Cucheta', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 4, descripcion: 'Cama en altura para ahorrar espacio.', modelPath: m('bedBunk'), thumbPath: t('bedBunk'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeChair', nombre: 'Sillón', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Sillón cómodo para leer.', modelPath: m('loungeChair'), thumbPath: t('loungeChair'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeChairRelax', nombre: 'Sillón relax', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Para recostarse un rato.', modelPath: m('loungeChairRelax'), thumbPath: t('loungeChairRelax'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeDesignChair', nombre: 'Sillón de diseño', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Sillón con estilo suave.', modelPath: m('loungeDesignChair'), thumbPath: t('loungeDesignChair'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeSofa', nombre: 'Sofá', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 2, descripcion: 'Sofá corto y mullido.', modelPath: m('loungeSofa'), thumbPath: t('loungeSofa'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeSofaLong', nombre: 'Sofá largo', categoria: 'mobiliario', capa: 'floor', ancho: 4, profundidad: 2, descripcion: 'Sofá grande para el cuarto.', modelPath: m('loungeSofaLong'), thumbPath: t('loungeSofaLong'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeSofaOttoman', nombre: 'Sofá con otomana', categoria: 'mobiliario', capa: 'floor', ancho: 4, profundidad: 2, descripcion: 'Sofá con descanso para pies.', modelPath: m('loungeSofaOttoman'), thumbPath: t('loungeSofaOttoman'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'loungeDesignSofa', nombre: 'Sofá diseño', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 2, descripcion: 'Sofá moderno y bajo.', modelPath: m('loungeDesignSofa'), thumbPath: t('loungeDesignSofa'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'benchCushion', nombre: 'Banqueta', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 1, descripcion: 'Banqueta con almohadón.', modelPath: m('benchCushion'), thumbPath: t('benchCushion'), colorVariants: V.fabric, defaultColor: 'natural' },
  { id: 'sideTableDrawers', nombre: 'Mesa de luz', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Con cajones, ideal junto a la cama.', modelPath: m('sideTableDrawers'), thumbPath: t('sideTableDrawers'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'sideTable', nombre: 'Mesa lateral', categoria: 'mobiliario', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Mesita chica para apoyar cosas.', modelPath: m('sideTable'), thumbPath: t('sideTable'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'cabinetBedDrawerTable', nombre: 'Cómoda baja', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 1, descripcion: 'Guardado bajo con superficie.', modelPath: m('cabinetBedDrawerTable'), thumbPath: t('cabinetBedDrawerTable'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'cabinetTelevision', nombre: 'Mueble de TV', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 1, descripcion: 'Mueble bajo para tele o deco.', modelPath: m('cabinetTelevision'), thumbPath: t('cabinetTelevision'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'cabinetTelevisionDoors', nombre: 'Mueble de TV con puertas', categoria: 'mobiliario', capa: 'floor', ancho: 3, profundidad: 1, descripcion: 'Guardado cerrado y superficie útil.', modelPath: m('cabinetTelevisionDoors'), thumbPath: t('cabinetTelevisionDoors'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'tableCoffee', nombre: 'Mesa ratona', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Mesa baja para el centro.', modelPath: m('tableCoffee'), thumbPath: t('tableCoffee'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'tableCoffeeSquare', nombre: 'Mesa ratona cuadrada', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Mesa baja cuadrada.', modelPath: m('tableCoffeeSquare'), thumbPath: t('tableCoffeeSquare'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'tableCoffeeGlass', nombre: 'Mesa ratona de vidrio', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Mesa baja liviana.', modelPath: m('tableCoffeeGlass'), thumbPath: t('tableCoffeeGlass'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'tableRound', nombre: 'Mesa redonda', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 2, descripcion: 'Mesa redonda para reuniones chicas.', modelPath: m('tableRound'), thumbPath: t('tableRound'), surfaceHost: true, colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'bookcaseOpenLow', nombre: 'Biblioteca baja (decorativa)', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 1, descripcion: 'Mueble decorativo; no guarda tus libros escaneados.', modelPath: m('bookcaseOpenLow'), thumbPath: t('bookcaseOpenLow'), colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'bookcaseClosedWide', nombre: 'Biblioteca cerrada (decorativa)', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 1, descripcion: 'Mueble decorativo; no guarda tus libros escaneados.', modelPath: m('bookcaseClosedWide'), thumbPath: t('bookcaseClosedWide'), colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'bookcaseClosedDoors', nombre: 'Biblioteca con puertas (decorativa)', categoria: 'mobiliario', capa: 'floor', ancho: 2, profundidad: 1, descripcion: 'Mueble decorativo; no guarda tus libros escaneados.', modelPath: m('bookcaseClosedDoors'), thumbPath: t('bookcaseClosedDoors'), colorVariants: V.warm, defaultColor: 'natural' },

  { id: 'laptop', nombre: 'Notebook', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Para apoyar sobre el escritorio.', modelPath: m('laptop'), thumbPath: t('laptop') },
  { id: 'computerScreen', nombre: 'Monitor', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Pantalla de escritorio.', modelPath: m('computerScreen'), thumbPath: t('computerScreen') },
  { id: 'computerKeyboard', nombre: 'Teclado', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Teclado para el escritorio.', modelPath: m('computerKeyboard'), thumbPath: t('computerKeyboard') },
  { id: 'computerMouse', nombre: 'Mouse', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Mouse para el escritorio.', modelPath: m('computerMouse'), thumbPath: t('computerMouse') },
  { id: 'televisionModern', nombre: 'Televisor', categoria: 'escritorio', capa: 'surface', ancho: 2, profundidad: 1, descripcion: 'Pantalla moderna para apoyar.', modelPath: m('televisionModern'), thumbPath: t('televisionModern') },
  { id: 'radio', nombre: 'Radio', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Radio pequeña de mesa.', modelPath: m('radio'), thumbPath: t('radio') },
  { id: 'speakerSmall', nombre: 'Parlante chico', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Parlante compacto.', modelPath: m('speakerSmall'), thumbPath: t('speakerSmall') },
  { id: 'lampRoundTable', nombre: 'Lámpara de mesa', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Luz cálida para la mesa.', modelPath: m('lampRoundTable'), thumbPath: t('lampRoundTable') },
  { id: 'lampSquareTable', nombre: 'Lámpara cuadrada', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Lámpara de mesa moderna.', modelPath: m('lampSquareTable'), thumbPath: t('lampSquareTable') },
  { id: 'plantSmall1', nombre: 'Plantita', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Detalle verde para la mesa.', modelPath: m('plantSmall1'), thumbPath: t('plantSmall1') },
  { id: 'plantSmall2', nombre: 'Plantita redonda', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Maceta chica decorativa.', modelPath: m('plantSmall2'), thumbPath: t('plantSmall2') },
  { id: 'plantSmall3', nombre: 'Plantita alta', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Planta pequeña de hojas altas.', modelPath: m('plantSmall3'), thumbPath: t('plantSmall3') },
  { id: 'books', nombre: 'Pila de libros', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Libros decorativos apilados.', modelPath: m('books'), thumbPath: t('books') },
  { id: 'bear', nombre: 'Peluche', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Un detalle tierno para el escritorio.', modelPath: m('bear'), thumbPath: t('bear') },
  { id: 'cardboardBoxClosed', nombre: 'Caja decorativa', categoria: 'escritorio', capa: 'surface', ancho: 1, profundidad: 1, descripcion: 'Caja cerrada para guardar cosas.', modelPath: m('cardboardBoxClosed'), thumbPath: t('cardboardBoxClosed') },

  { id: 'lampWall', nombre: 'Lámpara de pared', categoria: 'pared', capa: 'wall', ancho: 1, profundidad: 1, descripcion: 'Luz cálida en la pared.', modelPath: m('lampWall'), thumbPath: t('lampWall') },
  { id: 'coatRack', nombre: 'Perchero de pared', categoria: 'pared', capa: 'wall', ancho: 1, profundidad: 1, descripcion: 'Para colgar abrigo o mochila.', modelPath: m('coatRack'), thumbPath: t('coatRack') },
  { id: 'cuadro', nombre: 'Cuadro enmarcado', categoria: 'pared', capa: 'wall', ancho: 2, profundidad: 1, descripcion: 'Cuadro cálido para decorar la pared.', colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'repisa', nombre: 'Repisa flotante', categoria: 'pared', capa: 'wall', ancho: 2, profundidad: 1, descripcion: 'Repisa pequeña de madera.', colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'pizarra_corcho', nombre: 'Pizarra de corcho', categoria: 'pared', capa: 'wall', ancho: 2, profundidad: 1, descripcion: 'Para notas y recordatorios.', colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'reloj_pared', nombre: 'Reloj de pared', categoria: 'pared', capa: 'wall', ancho: 1, profundidad: 1, descripcion: 'Reloj analógico con hora real.', colorVariants: V.warm, defaultColor: 'natural' },

  { id: 'rugRectangle', nombre: 'Alfombra rectangular', categoria: 'decoracion', capa: 'rug', ancho: 3, profundidad: 2, descripcion: 'Alfombra suave para el piso.', modelPath: m('rugRectangle'), thumbPath: t('rugRectangle'), colorVariants: V.rug, defaultColor: 'natural' },
  { id: 'rugRounded', nombre: 'Alfombra ovalada', categoria: 'decoracion', capa: 'rug', ancho: 3, profundidad: 2, descripcion: 'Alfombra con bordes redondeados.', modelPath: m('rugRounded'), thumbPath: t('rugRounded'), colorVariants: V.rug, defaultColor: 'natural' },
  { id: 'rugRound', nombre: 'Alfombra redonda', categoria: 'decoracion', capa: 'rug', ancho: 2, profundidad: 2, descripcion: 'Alfombra redonda pequeña.', modelPath: m('rugRound'), thumbPath: t('rugRound'), colorVariants: V.rug, defaultColor: 'natural' },
  { id: 'rugSquare', nombre: 'Alfombra cuadrada', categoria: 'decoracion', capa: 'rug', ancho: 2, profundidad: 2, descripcion: 'Alfombra cuadrada y suave.', modelPath: m('rugSquare'), thumbPath: t('rugSquare'), colorVariants: V.rug, defaultColor: 'natural' },
  { id: 'pottedPlant', nombre: 'Planta grande', categoria: 'decoracion', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Planta de piso con maceta.', modelPath: m('pottedPlant'), thumbPath: t('pottedPlant') },
  { id: 'coatRackStanding', nombre: 'Perchero de pie', categoria: 'decoracion', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Perchero alto para ropa.', modelPath: m('coatRackStanding'), thumbPath: t('coatRackStanding'), colorVariants: V.warm, defaultColor: 'natural' },
  { id: 'speaker', nombre: 'Parlante', categoria: 'decoracion', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Parlante de pie.', modelPath: m('speaker'), thumbPath: t('speaker') },
  { id: 'lampRoundFloor', nombre: 'Lámpara de pie redonda', categoria: 'decoracion', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Luz cálida de pie.', modelPath: m('lampRoundFloor'), thumbPath: t('lampRoundFloor') },
  { id: 'lampSquareFloor', nombre: 'Lámpara de pie cuadrada', categoria: 'decoracion', capa: 'floor', ancho: 1, profundidad: 1, descripcion: 'Lámpara de pie moderna.', modelPath: m('lampSquareFloor'), thumbPath: t('lampSquareFloor') },
];

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((i) => [i.id, i])) as Record<CatalogItem['id'], CatalogItem>;
export const CATALOG_CATEGORIES: { id: FurnitureCategory; label: string }[] = [
  { id: 'funcionales', label: 'Funcionales' },
  { id: 'mobiliario', label: 'Mobiliario' },
  { id: 'escritorio', label: 'Escritorio' },
  { id: 'pared', label: 'Pared' },
  { id: 'decoracion', label: 'Decoración' },
];
