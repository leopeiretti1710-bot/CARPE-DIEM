import { create } from 'zustand';
import {
  getSupabase,
  getCurrentUserId,
  removeBookAsset,
  resolveBookAssetUrl,
  supabaseConfigured,
  uploadBookAsset,
} from '../lib/supabase';
import { fetchImageBlob, identifyBookFromImage, normalizeIsbn, type IdentifyCandidate, type IdentifyBookResult } from '../lib/bookIdentification';
import {
  DEMO_BOOKS,
  emptyBook,
  FACE_FIELDS,
  localUserId,
  type BookFace,
  type BookHighlight,
  type CalendarEvent,
  type DailyNote,
  type LibraryBook,
} from '../data/library';
import {
  clampToZone,
  findBookZone,
  getBookZones,
  isBookshelfStyleId,
  SHELF_STYLES,
  type BookZone,
  type BookshelfStyleId,
} from '../data/bookshelfStyles';
import { footprintWidth, sizeFor } from '../lib/bookAppearance';
import { useRoomStore } from './useRoomStore';

export type ShelfSlot = { shelf: number; index: number };
export const BOOKS_PER_SHELF = 8;
export const SHELF_COUNT = 2;
const BOOK_GAP = 0.006;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function slotFromPosition(pos: number | undefined): ShelfSlot {
  const p = Number.isFinite(pos) ? Math.max(0, Math.floor(pos as number)) : 0;
  return { shelf: Math.min(SHELF_COUNT - 1, Math.floor(p / BOOKS_PER_SHELF)), index: p % BOOKS_PER_SHELF };
}
export function positionFromSlot(shelf: number, index: number): number {
  return shelf * BOOKS_PER_SHELF + index;
}

const BOOKS_KEY = 'mi-oficina-3d-books-v1';
const INIT_KEY = 'mi-oficina-3d-books-initialized-v1';
const STYLE_KEY = 'mi-oficina-3d-bookshelf-style-v1';
const HIGHLIGHTS_KEY = 'mi-oficina-3d-highlights-v1';
const EVENTS_KEY = 'mi-oficina-3d-events-v1';
const DAILY_NOTES_KEY = 'mi-oficina-3d-daily-notes-v1';
const FACE_URLS_KEY = 'mi-oficina-3d-face-urls-v1';

function initialStyleId(): BookshelfStyleId {
  const fromRoom = useRoomStore.getState().items.find((i) => i.type === 'biblioteca')?.bookshelfStyle;
  if (isBookshelfStyleId(fromRoom)) return fromRoom;
  const stored = readLocal<string | null>(STYLE_KEY, null);
  return isBookshelfStyleId(stored) ? stored : 'classic';
}

function initialBookshelfColor(styleId: BookshelfStyleId): string {
  const fromRoom = useRoomStore.getState().items.find((i) => i.type === 'biblioteca')?.bookshelfColor;
  return fromRoom ?? SHELF_STYLES[styleId].defaultColor;
}

/** Semiancho real de un libro (incluye inclinación) para resolver colisiones sin huecos forzados. */
export function bookHalfWidth(book: LibraryBook): number {
  const [, h] = sizeFor(book);
  const tilt = Math.min(14, Math.abs(book.tilt_deg ?? 0)) * Math.PI / 180;
  return footprintWidth(book) / 2 + Math.sin(tilt) * h * 0.28;
}

function legacyPosition(book: LibraryBook): number {
  if (Number.isFinite(book.shelf_position)) return book.shelf_position as number;
  const shelf = Number.isFinite(book.shelf) ? (book.shelf as number) : 0;
  const index = Number.isFinite(book.slot_index) ? (book.slot_index as number) : 0;
  return shelf * BOOKS_PER_SHELF + index;
}

function positionFor(book: LibraryBook, zone: BookZone): number {
  const span = Math.max(0.001, zone.maxX - zone.minX);
  const index = Math.round(((book.shelf_x ?? 0) - zone.minX) / span * (BOOKS_PER_SHELF - 1));
  return positionFromSlot(zone.shelf, Math.min(BOOKS_PER_SHELF - 1, Math.max(0, index)));
}

/**
 * Convierte cualquier libro legacy (shelf_position / slot_index sin shelf_x) a posición
 * horizontal continua, juntando los libros de forma natural en lugar de separarlos en columnas.
 * También reacomoda y clampéa todo al estilo activo.
 */
export function normalizeBooks(rawBooks: LibraryBook[], styleId: BookshelfStyleId = initialStyleId()): LibraryBook[] {
  const zones = getBookZones(styleId);
  const maxShelf = zones.reduce((m, z) => Math.max(m, z.shelf), 0);
  const safeBooks = rawBooks
    .filter((b) => b && typeof b === 'object')
    .map((b) => ({
      ...b,
      title: typeof b.title === 'string' && b.title.trim() ? b.title : 'Libro sin título',
      author: typeof b.author === 'string' && b.author.trim() ? b.author : 'Autor desconocido',
      tilt_deg: Math.min(14, Math.max(-14, Number.isFinite(b.tilt_deg) ? (b.tilt_deg as number) : 0)),
    }))
    .sort((a, b) => legacyPosition(a) - legacyPosition(b));

  const groups = new Map<string, { zone: BookZone; books: LibraryBook[] }>();
  for (const book of safeBooks) {
    const rawShelf = Number.isFinite(book.shelf) ? (book.shelf as number) : slotFromPosition(book.shelf_position).shelf;
    const shelf = Math.min(maxShelf, Math.max(0, Math.round(rawShelf)));
    const desiredX = Number.isFinite(book.shelf_x) ? (book.shelf_x as number) : 0;
    const zone = findBookZone(styleId, shelf, desiredX);
    const key = `${zone.shelf}:${zone.segment}`;
    if (!groups.has(key)) groups.set(key, { zone, books: [] });
    groups.get(key)!.books.push(book);
  }

  const out: LibraryBook[] = [];
  for (const { zone, books } of groups.values()) {
    const halfs = books.map(bookHalfWidth);
    let cursor = zone.minX;
    const xs = books.map((book, i) => {
      const hasX = Number.isFinite(book.shelf_x);
      const desired = hasX ? (book.shelf_x as number) : cursor + halfs[i];
      // El libro arrastrado se detiene al tocar el vecino; nunca se solapa ni atraviesa madera.
      const x = Math.max(desired, cursor + halfs[i]);
      cursor = x + halfs[i] + BOOK_GAP;
      return x;
    });
    // Segunda pasada desde la derecha para mantener todo dentro del nicho.
    for (let i = books.length - 1; i >= 0; i--) {
      const max = zone.maxX - halfs[i];
      if (xs[i] > max) {
        xs[i] = max;
        if (i > 0) xs[i - 1] = Math.min(xs[i - 1], xs[i] - halfs[i - 1] - halfs[i] - BOOK_GAP);
      }
      xs[i] = Math.max(zone.minX + halfs[i], xs[i]);
    }
    books.forEach((book, i) => {
      const updated = { ...book, shelf: zone.shelf, shelf_x: Number(xs[i].toFixed(4)) };
      out.push({ ...updated, shelf_position: positionFor(updated, zone) });
    });
  }
  return out.sort((a, b) => (a.shelf ?? 0) - (b.shelf ?? 0) || (a.shelf_x ?? 0) - (b.shelf_x ?? 0));
}

function loadBooks(styleId: BookshelfStyleId): LibraryBook[] {
  const stored = readLocal<LibraryBook[] | null>(BOOKS_KEY, null);
  const initialized = readLocal<boolean>(INIT_KEY, false) || Array.isArray(stored);
  // Flag explícito: una vez inicializado (o vaciado), DEMO_BOOKS nunca vuelve a aparecer.
  const source = initialized ? (Array.isArray(stored) ? stored : []) : DEMO_BOOKS;
  writeLocal(INIT_KEY, true);
  if (!initialized) writeLocal(BOOKS_KEY, source);
  const normalized = normalizeBooks(source, styleId);
  if (!Array.isArray(stored)) writeLocal(BOOKS_KEY, normalized);
  return normalized;
}

/** Encuentra el hueco libre más cercano a `preferredX` dentro de un nicho, sin solapes. */
function findFreeX(books: LibraryBook[], zone: BookZone, preferredX: number, halfWidth: number): number {
  const intervals = books
    .filter((b) => (b.shelf ?? 0) === zone.shelf)
    .map((b) => ({ center: b.shelf_x ?? 0, half: bookHalfWidth(b) }))
    .filter((item) => item.center + item.half >= zone.minX && item.center - item.half <= zone.maxX)
    .sort((a, b) => a.center - b.center);
  const gaps: [number, number][] = [];
  let cursor = zone.minX;
  for (const it of intervals) {
    const start = Math.max(zone.minX, it.center - it.half - BOOK_GAP);
    if (start - cursor >= halfWidth * 2 + BOOK_GAP) gaps.push([cursor, start]);
    cursor = Math.max(cursor, it.center + it.half + BOOK_GAP);
  }
  if (zone.maxX - cursor >= halfWidth * 2 + BOOK_GAP) gaps.push([cursor, zone.maxX]);
  if (!gaps.length) return clampToZone(zone, preferredX, halfWidth);
  let best = gaps[0];
  let bestDist = Infinity;
  for (const gap of gaps) {
    const center = (gap[0] + gap[1]) / 2;
    const dist = Math.abs(center - preferredX);
    if (dist < bestDist) { bestDist = dist; best = gap; }
  }
  return clampToZone(zone, (best[0] + best[1]) / 2, halfWidth);
}

async function syncBookPositionsToCloud(books: LibraryBook[], ids?: Set<string>): Promise<void> {
  try {
    const sb = getSupabase();
    const uid = await getCurrentUserId();
    if (!sb || !uid) return;
    const rows = books.filter(
      (b) => (ids ? ids.has(b.id) : remoteSyncedBooks.has(b.id)) && UUID_RE.test(b.id),
    );
    for (const b of rows) {
      const { error } = await sb.from('books').update({
        shelf: b.shelf ?? 0,
        shelf_x: b.shelf_x ?? 0,
        tilt_deg: b.tilt_deg ?? 0,
        shelf_position: b.shelf_position ?? 0,
      }).eq('id', b.id).eq('user_id', uid);
      if (error) throw error;
    }
  } catch (err) {
    console.error('[biblioteca] No se pudieron sincronizar las posiciones de los libros:', err);
  }
}

// Libros confirmados en Supabase; si la red falla, el libro sigue existiendo en local
// y se sincroniza en cuanto vuelva la conexión (sin convertir el escaneo en un error).
const remoteSyncedBooks = new Set<string>();
const pendingRemoteBooks = new Map<string, Promise<boolean>>();

async function waitForRemoteBook(id: string): Promise<boolean> {
  const pending = pendingRemoteBooks.get(id);
  if (pending) await pending;
  return remoteSyncedBooks.has(id);
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento lleno o deshabilitado */ }
}

async function remoteContext(): Promise<{ sb: ReturnType<typeof getSupabase>; userId: string | null }> {
  try {
    const sb = getSupabase();
    return { sb, userId: sb ? await getCurrentUserId() : null };
  } catch {
    return { sb: null, userId: null };
  }
}

function loadFaceUrls(): Record<string, string> {
  // Las URLs blob: mueren al recargar la página; no las dejamos colgadas.
  const stored = readLocal<Record<string, string>>(FACE_URLS_KEY, {});
  return Object.fromEntries(Object.entries(stored).filter(([, url]) => !url.startsWith('blob:')));
}

type LibraryState = {
  books: LibraryBook[];
  bookshelfStyle: BookshelfStyleId;
  bookshelfColor: string;
  setBookshelfStyle: (styleId: BookshelfStyleId, color?: string) => void;
  highlights: BookHighlight[];
  events: CalendarEvent[];
  dailyNotes: DailyNote[];
  faceUrls: Record<string, string>;
  loading: boolean;
  userId: string;
  signedIn: boolean;
  error: string | null;
  notice: string | null;
  deleteError: string | null;
  clearDeleteError: () => void;
  identifyingBookId: string | null;
  lastIdentification: Record<string, IdentifyBookResult | undefined>;
  syncFromCloud: () => Promise<void>;
  createBook: (slot?: ShelfSlot) => Promise<LibraryBook>;
  createBookAt: (shelf: number, x: number) => Promise<LibraryBook>;
  createBookWithFace: (slot: ShelfSlot | undefined, face: BookFace, blob: Blob) => Promise<LibraryBook>;
  identifyBook: (bookId: string, blob: Blob, face: BookFace) => Promise<IdentifyBookResult>;
  applyIdentifiedCandidate: (bookId: string, candidate: IdentifyCandidate) => Promise<void>;
  updateBook: (id: string, patch: Partial<LibraryBook>) => Promise<void>;
  moveBookToX: (bookId: string, shelf: number, x: number, tiltDeg?: number) => Promise<void>;
  updateBookFace: (id: string, face: BookFace, blob: Blob | null) => Promise<void>;
  deleteBook: (id: string) => Promise<void>;
  addHighlight: (highlight: Omit<BookHighlight, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  updateHighlight: (id: string, patch: Partial<BookHighlight>) => Promise<void>;
  deleteHighlight: (id: string) => Promise<void>;
  applyCommunityFace: (bookId: string, face: BookFace, storagePath: string) => Promise<void>;
  addEvent: (event: Omit<CalendarEvent, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  upsertDailyNote: (noteDate: string, patch: Partial<Pick<DailyNote, 'priorities' | 'summary_note'>>) => Promise<void>;
  setNotice: (notice: string | null) => void;
};



async function makePlaceholderFaceBlob(face: BookFace, title: string, author: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const specs: Record<string, [number, number]> = {
    cover: [600, 900], spine: [160, 900], back_cover: [600, 900], edge: [120, 900], top: [600, 140], bottom: [600, 140],
  };
  const [w, h] = specs[face] ?? [400, 600];
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // crema / c?lido dominante
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#F6EBDD');
  g.addColorStop(1, '#E8D7C3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(120,90,70,0.08)';
  for (let i = 0; i < h; i += 6) ctx.fillRect(0, i, w, 1);
  ctx.strokeStyle = 'rgba(120,90,70,0.18)';
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth*2, h - ctx.lineWidth*2);
  ctx.fillStyle = '#7A5C4A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (face === 'spine') {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 34px Georgia, serif';
    const t = (title || 'Libro').slice(0, 28);
    ctx.fillText(t, 0, 0);
    ctx.restore();
  } else if (face === 'back_cover') {
    ctx.font = '24px Georgia, serif';
    ctx.fillText((author || '').slice(0, 26), w/2, h*0.82);
  } else if (face === 'edge' || face === 'top' || face === 'bottom') {
    ctx.fillStyle = 'rgba(120,90,70,0.28)';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('?', w/2, h/2);
  }
  return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/webp', 0.82));
}
function faceUrlKey(bookId: string, face: BookFace): string {
  return `${bookId}:${face}`;
}

function upsertLocal<T extends { id: string }>(items: T[], value: T): T[] {
  const index = items.findIndex((item) => item.id === value.id);
  if (index === -1) return [...items, value];
  const next = [...items];
  next[index] = value;
  return next;
}



export const useLibraryStore = create<LibraryState>((set, get) => ({
  books: (() => {
    const style = initialStyleId();
    writeLocal(STYLE_KEY, style);
    return loadBooks(style);
  })(),
  bookshelfStyle: initialStyleId(),
  bookshelfColor: initialBookshelfColor(initialStyleId()),
  setBookshelfStyle: (styleId, color) => {
    if (!isBookshelfStyleId(styleId)) return;
    const nextColor = color ?? SHELF_STYLES[styleId].defaultColor;
    const books = normalizeBooks(get().books, styleId);
    set({ books, bookshelfStyle: styleId, bookshelfColor: nextColor });
    writeLocal(BOOKS_KEY, books);
    writeLocal(STYLE_KEY, styleId);
    useRoomStore.getState().setBookshelfStyle(styleId, nextColor);
    void syncBookPositionsToCloud(books);
  },
  highlights: readLocal<BookHighlight[]>(HIGHLIGHTS_KEY, []),
  events: readLocal<CalendarEvent[]>(EVENTS_KEY, []),
  dailyNotes: readLocal<DailyNote[]>(DAILY_NOTES_KEY, []),
  faceUrls: loadFaceUrls(),
  loading: false,
  userId: typeof window === 'undefined' ? 'local' : localUserId(),
  signedIn: false,
  error: null,
  deleteError: null,
  notice: supabaseConfigured
    ? null
    : 'Sin conexi?n a Supabase: tus libros se guardan solo en este dispositivo.',
  identifyingBookId: null,
  lastIdentification: {},

  setNotice: (notice) => set({ notice }),
  clearDeleteError: () => set({ deleteError: null }),

  identifyBook: async (bookId, blob, face) => {
    const book = get().books.find((b) => b.id === bookId);
    if (!book) return { title: '', author: '', isbn: null, pageCount: null, coverUrl: null, description: null, error: 'No encontramos el libro.' };
    set({ identifyingBookId: bookId, notice: null });
    try {
      const result = await identifyBookFromImage(blob, face);
      set((state) => ({ lastIdentification: { ...state.lastIdentification, [bookId]: result } }));

      if (result.error && !result.title && !result.candidates?.length) {
        set({ notice: result.error });
        return result;
      }

      const patch: Partial<LibraryBook> = {};
      const isPlaceholderTitle = !book.title || book.title === 'Libro sin t?tulo';
      const isPlaceholderAuthor = !book.author || book.author === 'Autor desconocido';
      if (result.title && isPlaceholderTitle) patch.title = result.title;
      if (result.author && isPlaceholderAuthor) patch.author = result.author;
      const isbn = normalizeIsbn(result.isbn ?? null);
      if (isbn && !book.isbn) patch.isbn = isbn;
      if (typeof result.pageCount === 'number' && result.pageCount > 0 && !book.page_count) patch.page_count = result.pageCount;

      if (Object.keys(patch).length > 0) {
        await get().updateBook(bookId, patch);
      }

      // completar tapa si falta y hay coverUrl
      const latest = get().books.find((b) => b.id === bookId) ?? { ...book, ...patch };
      if (result.coverUrl && !latest.cover_path) {
        const coverBlob = await fetchImageBlob(result.coverUrl);
        if (coverBlob) {
          await get().updateBookFace(bookId, 'cover', coverBlob);
        }
      }

      // Texturas temporales est?ticas para caras faltantes (solo preview local, no se suben)
      const after = get().books.find((b) => b.id === bookId);
      if (after) {
        const missingFaces: BookFace[] = (['edge','top','bottom','back_cover'] as BookFace[]).filter((f) => !after[FACE_FIELDS[f]] && !get().faceUrls[`${bookId}:${f}`]);
        if (missingFaces.length > 0) {
          const urls = { ...get().faceUrls };
          for (const face of missingFaces) {
            const blob = await makePlaceholderFaceBlob(face, after.title, after.author);
            const prev = urls[faceUrlKey(bookId, face)];
            if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
            urls[faceUrlKey(bookId, face)] = URL.createObjectURL(blob);
          }
          set({ faceUrls: urls });
          // no persistimos blob: urls (ya se filtran al cargar)
        }
      }

      if (result.title || result.author || result.isbn) {
        set({ notice: result.error ? result.error : 'Libro identificado autom?ticamente. Revis? los datos si quer?s.' });
      } else {
        set({ notice: result.error ?? 'No pudimos identificarlo autom?ticamente; pod?s completar el t?tulo a mano.' });
      }
      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'No se pudo identificar el libro.';
      set({ notice: 'No pudimos identificarlo autom?ticamente; pod?s completar el t?tulo a mano.' });
      return { title: '', author: '', isbn: null, pageCount: null, coverUrl: null, description: null, error: message, code: 'exception' };
    } finally {
      set((state) => ({ identifyingBookId: state.identifyingBookId === bookId ? null : state.identifyingBookId }));
    }
  },

  applyIdentifiedCandidate: async (bookId, candidate) => {
    const book = get().books.find((b) => b.id === bookId);
    if (!book) return;
    const patch: Partial<LibraryBook> = {};
    if (candidate.title) patch.title = candidate.title;
    if (candidate.author) patch.author = candidate.author;
    const isbn = normalizeIsbn(candidate.isbn ?? null);
    if (isbn) patch.isbn = isbn;
    if (typeof candidate.pageCount === 'number' && candidate.pageCount > 0) patch.page_count = candidate.pageCount;
    await get().updateBook(bookId, patch);
    if (candidate.coverUrl && !book.cover_path) {
      const coverBlob = await fetchImageBlob(candidate.coverUrl);
      if (coverBlob) await get().updateBookFace(bookId, 'cover', coverBlob);
    }
    set({ notice: 'Datos del libro actualizados.' });
  },

  applyCommunityFace: async (bookId, face, storagePath) => {
    const field = FACE_FIELDS[face];
    set((state) => ({
      books: state.books.map((b) => (b.id === bookId ? { ...b, [field]: storagePath } : b)),
    }));
    const sb = getSupabase();
    const userId = await getCurrentUserId();
    const book = get().books.find((b) => b.id === bookId);
    if (sb && userId && book) {
      await sb.from('books').update({ [field]: storagePath }).eq('id', bookId);
    }
    const url = await resolveBookAssetUrl(storagePath);
    if (url) {
      set((state) => ({ faceUrls: { ...state.faceUrls, [`${bookId}:${face}`]: url } }));
      const next = { ...get().faceUrls };
      writeLocal(FACE_URLS_KEY, next);
    }
    writeLocal(BOOKS_KEY, get().books);
  },

  syncFromCloud: async () => {
    const sb = getSupabase();
    if (!sb) return;
    set({ loading: true });
    const { data: auth } = await sb.auth.getUser();
    const user = auth.user;
    if (!user) {
      set({ loading: false, signedIn: false });
      return;
    }
    const [booksRes, highlightsRes, eventsRes, notesRes] = await Promise.all([
      sb.from('books').select('*').eq('user_id', user.id).order('shelf_position', { ascending: true }),
      sb.from('book_highlights').select('*').eq('user_id', user.id).order('page_number', { ascending: true }),
      sb.from('calendar_events').select('*').eq('user_id', user.id).order('event_date', { ascending: true }),
      sb.from('daily_notes').select('*').eq('user_id', user.id),
    ]);
    if (booksRes.error) console.error('[biblioteca] Error al cargar libros de la nube:', booksRes.error);
    const books = normalizeBooks((booksRes.data ?? []) as LibraryBook[], get().bookshelfStyle);
    const highlights = (highlightsRes.data ?? []) as BookHighlight[];
    const events = (eventsRes.data ?? []) as CalendarEvent[];
    const dailyNotes = (notesRes.data ?? []) as DailyNote[];
    writeLocal(INIT_KEY, true);
    writeLocal(BOOKS_KEY, books);
    writeLocal(HIGHLIGHTS_KEY, highlights);
    writeLocal(EVENTS_KEY, events);
    writeLocal(DAILY_NOTES_KEY, dailyNotes);
    remoteSyncedBooks.clear();
    for (const book of books) remoteSyncedBooks.add(book.id);
    set({ books, highlights, events, dailyNotes, userId: user.id, signedIn: true, loading: false });

    const urls: Record<string, string> = {};
    await Promise.all(
      books.flatMap((book) =>
        (Object.keys(FACE_FIELDS) as BookFace[]).map(async (face) => {
          const path = book[FACE_FIELDS[face]] as string | null;
          const url = await resolveBookAssetUrl(path);
          if (url) urls[faceUrlKey(book.id, face)] = url;
        }),
      ),
    );
    writeLocal(FACE_URLS_KEY, urls);
    set({ faceUrls: { ...get().faceUrls, ...urls } });
  },

  createBook: async (slot?: ShelfSlot) => {
    const style = get().bookshelfStyle;
    const zones = getBookZones(style);
    const maxShelf = zones.reduce((m, z) => Math.max(m, z.shelf), 0);
    if (slot) {
      const shelf = Math.min(maxShelf, Math.max(0, slot.shelf));
      const z = findBookZone(style, shelf, 0);
      const x = z.minX + (slot.index + 0.5) / BOOKS_PER_SHELF * (z.maxX - z.minX);
      return get().createBookAt(shelf, x);
    }
    return get().createBookAt(0, zones[0].minX + 0.08);
  },

  createBookAt: async (shelf, desiredX) => {
    const style = get().bookshelfStyle;
    const zones = getBookZones(style);
    const existing = get().books;
    const draft = emptyBook(get().userId);
    const half = bookHalfWidth(draft);
    const maxShelf = zones.reduce((m, z) => Math.max(m, z.shelf), 0);
    const preferredShelf = Math.min(maxShelf, Math.max(0, Math.round(shelf)));
    const preferredX = Number.isFinite(desiredX) ? desiredX : zones[0].minX + half;
    let zone = findBookZone(style, preferredShelf, preferredX);
    let x = findFreeX(existing, zone, preferredX, half);
    const fits = (z: BookZone, target: number) =>
      existing.filter((b) => (b.shelf ?? 0) === z.shelf)
        .every((b) => Math.abs((b.shelf_x ?? 0) - target) >= half + bookHalfWidth(b) + BOOK_GAP);
    if (!fits(zone, x)) {
      for (const candidate of zones) {
        const cx = findFreeX(existing, candidate, (candidate.minX + candidate.maxX) / 2, half);
        if (fits(candidate, cx)) { zone = candidate; x = cx; break; }
      }
    }
    const toCreate: LibraryBook = {
      ...draft,
      shelf: zone.shelf,
      shelf_x: Number(x.toFixed(4)),
      tilt_deg: 0,
      shelf_position: 0,
    };
    toCreate.shelf_position = positionFor(toCreate, zone);
    // Local primero: el libro queda creado aunque no haya sesión o falle la red.
    const books = normalizeBooks([...existing, toCreate], style);
    const created = books.find((b) => b.id === toCreate.id) ?? toCreate;
    set({ books });
    writeLocal(BOOKS_KEY, books);

    const { sb, userId } = await remoteContext();
    if (sb && userId) {
      const sync = (async () => {
        const payload = { ...created, user_id: userId };
        const { error } = await sb.from('books').insert(payload);
        if (error) return false;
        remoteSyncedBooks.add(created.id);
        const current = upsertLocal(get().books, { ...(get().books.find((b) => b.id === created.id) ?? created), user_id: userId });
        set({ books: current });
        writeLocal(BOOKS_KEY, current);
        return true;
      })().catch(() => false).finally(() => { pendingRemoteBooks.delete(toCreate.id); });
      pendingRemoteBooks.set(toCreate.id, sync);
      void sync.then((ok) => {
        if (!ok) get().setNotice('Libro guardado en este dispositivo; no se pudo sincronizar con la nube.');
      });
    }
    return created;
  },

  createBookWithFace: async (slot, face, blob) => {
    const created = await get().createBook(slot);
    await get().updateBookFace(created.id, face, blob);
    return created;
  },

  updateBook: async (id, patch) => {
    const current = get().books.find((book) => book.id === id);
    if (!current) return;
    const updated: LibraryBook = { ...current, ...patch, updated_at: new Date().toISOString() };
    const books = upsertLocal(get().books, updated);
    set({ books });
    writeLocal(BOOKS_KEY, books);
    void (async () => {
      if (!(await waitForRemoteBook(id))) return;
      const { sb, userId } = await remoteContext();
      if (!sb || !userId) return;
      const { error } = await sb.from('books').update(patch).eq('id', id).eq('user_id', userId);
      if (error) get().setNotice('Cambios guardados en este dispositivo; no se pudo sincronizar con la nube.');
    })();
  },

  moveBookToX: async (bookId, shelf, x, tiltDeg) => {
    const style = get().bookshelfStyle;
    const all = get().books;
    const moving = all.find((b) => b.id === bookId);
    if (!moving) return;
    let zone = findBookZone(style, shelf, x);
    const half = bookHalfWidth(moving);
    let target = clampToZone(zone, x, half);
    // Colisión suave: el libro se detiene justo al tocar al vecino, sin saltos ni huecos fijos.
    const blockers = all
      .filter((other) => other.id !== bookId && (other.shelf ?? 0) === zone.shelf)
      .map((other) => ({ x: other.shelf_x ?? 0, minDist: half + bookHalfWidth(other) + BOOK_GAP }))
      .sort((a, b) => a.x - b.x);
    for (const b of blockers) {
      const low = b.x - b.minDist;
      const high = b.x + b.minDist;
      if (target >= low && target <= high) {
        target = Math.abs(target - low) <= Math.abs(target - high) ? low : high;
      }
    }
    target = clampToZone(zone, target, half);
    const tilt = Math.min(14, Math.max(-14, Number.isFinite(tiltDeg) ? (tiltDeg as number) : (moving.tilt_deg ?? 0)));
    const updated: LibraryBook = {
      ...moving,
      shelf: zone.shelf,
      shelf_x: Number(target.toFixed(4)),
      tilt_deg: Number(tilt.toFixed(1)),
      updated_at: new Date().toISOString(),
    };
    updated.shelf_position = positionFor(updated, zone);
    const books = upsertLocal(all, updated);
    set({ books });
    writeLocal(BOOKS_KEY, books);
    void syncBookPositionsToCloud(books, new Set([bookId]));
  },

  updateBookFace: async (id, face, blob) => {
    const book = get().books.find((item) => item.id === id);
    if (!book) return;
    const field = FACE_FIELDS[face];
    const oldPath = book[field] as string | null;
    const localPath = blob ? `local://${id}/${face}` : null;

    // La cara queda visible de inmediato en local, sin depender de Storage ni de la red.
    const urls = { ...get().faceUrls };
    const prevUrl = urls[faceUrlKey(id, face)];
    if (prevUrl?.startsWith('blob:')) URL.revokeObjectURL(prevUrl);
    if (blob) urls[faceUrlKey(id, face)] = URL.createObjectURL(blob);
    else delete urls[faceUrlKey(id, face)];
    set({ faceUrls: urls });
    writeLocal(FACE_URLS_KEY, urls);
    const localBooks = upsertLocal(get().books, { ...book, [field]: localPath, updated_at: new Date().toISOString() } as LibraryBook);
    set({ books: localBooks });
    writeLocal(BOOKS_KEY, localBooks);

    if (!blob) {
      // Quitar foto: limpieza remota solo con sesión y UUID válido, sin reactivar la cara.
      void (async () => {
        try {
          const sb = getSupabase();
          const userId = await getCurrentUserId();
          if (!sb || !userId || !UUID_RE.test(id)) return;
          if (oldPath && !oldPath.startsWith('local://')) {
            const { error } = await sb.from('books').update({ [field]: null }).eq('id', id).eq('user_id', userId);
            if (error) throw error;
            await removeBookAsset(oldPath);
          } else {
            const { error } = await sb.from('books').update({ [field]: null }).eq('id', id).eq('user_id', userId);
            if (error) throw error;
          }
        } catch (err) {
          console.error(`[biblioteca] No se pudo quitar la foto "${face}" del libro ${id}:`, err);
          set({ deleteError: 'No se pudo quitar la foto de la nube; se quitó de este dispositivo.' });
        }
      })();
      return;
    }
    // Subida a Supabase en segundo plano: si falla, el libro y su foto siguen en local.
    void (async () => {
      try {
        if (!(await waitForRemoteBook(id))) {
          get().setNotice('Foto guardada en este dispositivo; no se pudo sincronizar con la nube.');
          return;
        }
        const { sb, userId } = await remoteContext();
        if (!sb || !userId) {
          get().setNotice('Foto guardada en este dispositivo; no se pudo sincronizar con la nube.');
          return;
        }
        const newPath = await uploadBookAsset(userId, id, face, blob);
        const { error } = await sb.from('books').update({ [field]: newPath }).eq('id', id).eq('user_id', userId);
        if (error) throw error;
        // Opt-in comunidad: registrar cara compartida por ISBN (solo si el usuario lo activó)
        const latestBook = get().books.find((b) => b.id === id);
        const isbn = normalizeIsbn(latestBook?.isbn ?? null);
        if (isbn && latestBook?.share_community_faces) {
          await sb.from('community_book_faces').upsert(
            { isbn, face, storage_path: newPath, uploaded_by: userId },
            { onConflict: 'isbn,face,storage_path', ignoreDuplicates: true },
          );
        }
        const remoteUrl = await resolveBookAssetUrl(newPath);
        const nextUrls = { ...get().faceUrls };
        const currentBlobUrl = nextUrls[faceUrlKey(id, face)];
        if (currentBlobUrl?.startsWith('blob:')) URL.revokeObjectURL(currentBlobUrl);
        if (remoteUrl) nextUrls[faceUrlKey(id, face)] = remoteUrl;
        set({ faceUrls: nextUrls });
        writeLocal(FACE_URLS_KEY, { ...get().faceUrls });
        const syncedBooks = upsertLocal(get().books, { ...(get().books.find((b) => b.id === id) ?? book), [field]: newPath } as LibraryBook);
        set({ books: syncedBooks });
        writeLocal(BOOKS_KEY, syncedBooks);
        if (oldPath && oldPath !== newPath && !oldPath.startsWith('local://')) await removeBookAsset(oldPath);
      } catch (err) {
        console.error(`[biblioteca] No se pudo subir la foto "${face}" del libro ${id}:`, err);
        get().setNotice('Foto guardada en este dispositivo; no se pudo subir a la nube.');
      }
    })();
  },

  deleteBook: async (id) => {
    // Local-first: el libro desaparece al instante del estado y localStorage (incluso si queda en 0).
    const book = get().books.find((item) => item.id === id);
    const books = get().books.filter((item) => item.id !== id);
    const highlights = get().highlights.filter((item) => item.book_id !== id);
    const urls = { ...get().faceUrls };
    for (const key of Object.keys(urls)) {
      if (key.startsWith(`${id}:`)) {
        if (urls[key].startsWith('blob:')) URL.revokeObjectURL(urls[key]);
        delete urls[key];
      }
    }
    remoteSyncedBooks.delete(id);
    pendingRemoteBooks.delete(id);
    set({ books, highlights, faceUrls: urls, deleteError: null });
    writeLocal(BOOKS_KEY, books);
    writeLocal(HIGHLIGHTS_KEY, highlights);
    writeLocal(FACE_URLS_KEY, urls);

    // Remoto en segundo plano: solo con sesión activa y un UUID real (nunca IDs demo/locales).
    void (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const remoteId = await getCurrentUserId();
      if (!remoteId) return;
      if (!UUID_RE.test(id)) return;
      try {
        if (book) {
          for (const face of Object.keys(FACE_FIELDS) as BookFace[]) {
            const path = book[FACE_FIELDS[face]] as string | null;
            if (path && !path.startsWith('local://')) await removeBookAsset(path);
          }
        }
        const { error } = await sb.from('books').delete().eq('id', id).eq('user_id', remoteId);
        if (error) throw error;
      } catch (err) {
        console.error(`[biblioteca] No se pudo borrar el libro ${id} de la nube:`, err);
        const detail = err instanceof Error ? err.message : 'error de conexión';
        set({ deleteError: `No se pudo borrar el libro de la nube (${detail}). Se eliminó de este dispositivo; intentá de nuevo más tarde.` });
      }
    })();
  },

  addHighlight: async (input) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const now = new Date().toISOString();
    const highlight: BookHighlight = {
      ...input,
      id: crypto.randomUUID(),
      user_id: remoteId ?? get().userId,
      created_at: now,
      updated_at: now,
    };
    const highlights = [...get().highlights, highlight].sort((a, b) => a.page_number - b.page_number);
    set({ highlights });
    writeLocal(HIGHLIGHTS_KEY, highlights);
    if (sb && remoteId) await sb.from('book_highlights').insert(highlight);
  },

  updateHighlight: async (id, patch) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const current = get().highlights.find((item) => item.id === id);
    if (!current) return;
    const updated = { ...current, ...patch, updated_at: new Date().toISOString() };
    const highlights = upsertLocal(get().highlights, updated).sort((a, b) => a.page_number - b.page_number);
    set({ highlights });
    writeLocal(HIGHLIGHTS_KEY, highlights);
    if (sb && remoteId) await sb.from('book_highlights').update(patch).eq('id', id).eq('user_id', remoteId);
  },

  deleteHighlight: async (id) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    if (sb && remoteId) await sb.from('book_highlights').delete().eq('id', id).eq('user_id', remoteId);
    const highlights = get().highlights.filter((item) => item.id !== id);
    set({ highlights });
    writeLocal(HIGHLIGHTS_KEY, highlights);
  },

  addEvent: async (input) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const event: CalendarEvent = {
      ...input,
      id: crypto.randomUUID(),
      user_id: remoteId ?? get().userId,
      priority: input.priority ?? 'normal',
      block_type: input.block_type ?? 'event',
      completed: input.completed ?? false,
    };
    const events = [...get().events, event];
    set({ events });
    writeLocal(EVENTS_KEY, events);
    if (sb && remoteId) await sb.from('calendar_events').insert(event);
  },

  updateEvent: async (id, patch) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const current = get().events.find((e) => e.id === id);
    if (!current) return;
    const updated: CalendarEvent = { ...current, ...patch, updated_at: new Date().toISOString() };
    const events = upsertLocal(get().events, updated);
    set({ events });
    writeLocal(EVENTS_KEY, events);
    if (sb && remoteId) await sb.from('calendar_events').update(patch).eq('id', id).eq('user_id', remoteId);
  },

  deleteEvent: async (id) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    if (sb && remoteId) await sb.from('calendar_events').delete().eq('id', id).eq('user_id', remoteId);
    const events = get().events.filter((item) => item.id !== id);
    set({ events });
    writeLocal(EVENTS_KEY, events);
  },

  upsertDailyNote: async (noteDate, patch) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const userId = remoteId ?? get().userId;
    const existing = get().dailyNotes.find((n) => n.note_date === noteDate && n.user_id === userId);
    const next: DailyNote = {
      id: existing?.id ?? crypto.randomUUID(),
      user_id: userId,
      note_date: noteDate,
      priorities: patch.priorities ?? existing?.priorities ?? ['', '', ''],
      summary_note: patch.summary_note ?? existing?.summary_note ?? '',
      updated_at: new Date().toISOString(),
    };
    const dailyNotes = upsertLocal(get().dailyNotes, next);
    set({ dailyNotes });
    writeLocal(DAILY_NOTES_KEY, dailyNotes);
    if (sb && remoteId) {
      await sb.from('daily_notes').upsert({
        user_id: userId,
        note_date: noteDate,
        priorities: next.priorities,
        summary_note: next.summary_note,
        updated_at: next.updated_at,
      }, { onConflict: 'user_id,note_date' });
    }
  },
}));
