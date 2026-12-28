export type BookFace = 'cover' | 'spine' | 'back_cover' | 'edge' | 'top' | 'bottom';
export type BookStatus = 'por_leer' | 'leyendo' | 'leido';
export type DisplayMode = 'spine' | 'cover';

export type BookHighlight = {
  id: string;
  user_id: string;
  book_id: string;
  page_number: number;
  page_end: number | null;
  excerpt: string;
  observation: string;
  created_at?: string;
  updated_at?: string;
};

export type LibraryBook = {
  id: string;
  user_id: string;
  title: string;
  author: string;
  isbn: string | null;
  cover_path: string | null;
  model_path: string | null;
  notes: string;
  spine_path: string | null;
  back_cover_path: string | null;
  edge_path: string | null;
  top_path: string | null;
  bottom_path: string | null;
  page_count: number | null;
  current_page: number | null;
  display_mode: DisplayMode;
  status: BookStatus;
  rating: number | null;
  /** Legacy: índice de ranura 0..15; se mantiene por compatibilidad. */
  shelf_position: number;
  /** Fila del estante (0-based) según el estilo activo. */
  shelf?: number | null;
  /** Posición horizontal continua en metros, relativa al centro del estante. */
  shelf_x?: number | null;
  /** Inclinación suave del libro apoyado, en grados. */
  tilt_deg?: number | null;
  /** Legacy: índice dentro de la fila. */
  slot_index?: number | null;
  width_cm: number | null;
  height_cm: number | null;
  thickness_cm: number | null;
  share_community_faces: boolean;
  created_at?: string;
  updated_at?: string;
};

export type CalendarPriority = 'low' | 'normal' | 'high';
export type CalendarBlockType = 'event' | 'task' | 'focus';

export type CalendarEvent = {
  id: string;
  user_id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  notes: string;
  event_time?: string | null; // HH:mm
  duration_minutes?: number | null;
  priority?: CalendarPriority;
  block_type?: CalendarBlockType;
  completed?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type DailyNote = {
  id: string;
  user_id: string;
  note_date: string; // YYYY-MM-DD
  priorities: string[];
  summary_note: string;
  updated_at?: string;
};

export const FACE_LABELS: Record<BookFace, string> = {
  cover: 'Tapa',
  spine: 'Lomo',
  back_cover: 'Contratapa',
  edge: 'Canto lateral',
  top: 'Arriba',
  bottom: 'Abajo',
};

export const FACE_ASPECTS: Record<BookFace, number> = {
  cover: 0.72,
  spine: 0.18,
  back_cover: 0.72,
  edge: 0.12,
  top: 4.2,
  bottom: 4.2,
};

export const FACE_FIELDS: Record<BookFace, keyof LibraryBook> = {
  cover: 'cover_path',
  spine: 'spine_path',
  back_cover: 'back_cover_path',
  edge: 'edge_path',
  top: 'top_path',
  bottom: 'bottom_path',
};

export const STATUS_LABELS: Record<BookStatus, string> = {
  por_leer: 'Por leer',
  leyendo: 'Leyendo',
  leido: 'Leído',
};

export function emptyBook(userId: string): LibraryBook {
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    title: 'Libro sin título',
    author: 'Autor desconocido',
    cover_path: null,
    model_path: null,
    notes: '',
    spine_path: null,
    back_cover_path: null,
    edge_path: null,
    top_path: null,
    bottom_path: null,
    page_count: null,
    current_page: null,
    display_mode: 'spine',
    status: 'por_leer',
    rating: null,
    shelf_position: 0,
    shelf: 0,
    shelf_x: null,
    tilt_deg: 0,
    width_cm: null,
    height_cm: null,
    thickness_cm: null,
    isbn: null,
    share_community_faces: false,
  };
}

export function localUserId(): string {
  const key = 'mi-oficina-3d-local-user';
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}


export const DEMO_BOOKS: LibraryBook[] = [
  { ...emptyBook('demo'), id: 'demo-1', title: 'La casa luminosa', author: 'Ana F. R?os', status: 'leyendo', display_mode: 'spine', shelf_position: 0, shelf: 0, shelf_x: -0.62, notes: 'Un libro de ejemplo para probar la biblioteca.', page_count: 224 },
  { ...emptyBook('demo'), id: 'demo-2', title: 'Taller de cer?mica', author: 'M. Soler', status: 'por_leer', display_mode: 'spine', shelf_position: 1, shelf: 0, shelf_x: -0.4, notes: '', page_count: 160 },
  { ...emptyBook('demo'), id: 'demo-3', title: 'Diario de viaje', author: 'L. Pereyra', status: 'leido', display_mode: 'spine', shelf_position: 8, shelf: 1, shelf_x: -0.54, notes: '', page_count: 312 },
  { ...emptyBook('demo'), id: 'demo-4', title: 'Cocina de estaci?n', author: 'J. Molina', status: 'por_leer', display_mode: 'spine', shelf_position: 9, shelf: 1, shelf_x: -0.31, notes: '', page_count: 198 },
];
