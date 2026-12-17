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
  shelf_position: number;
  width_cm: number | null;
  height_cm: number | null;
  thickness_cm: number | null;
  created_at?: string;
  updated_at?: string;
};

export type CalendarEvent = {
  id: string;
  user_id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  notes: string;
  created_at?: string;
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
    width_cm: null,
    height_cm: null,
    thickness_cm: null,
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
