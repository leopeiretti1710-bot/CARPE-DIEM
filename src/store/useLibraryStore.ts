import { create } from 'zustand';
import {
  getSupabase,
  getCurrentUserId,
  removeBookAsset,
  resolveBookAssetUrl,
  supabaseConfigured,
  uploadBookAsset,
} from '../lib/supabase';
import {
  emptyBook,
  FACE_FIELDS,
  localUserId,
  type BookFace,
  type BookHighlight,
  type CalendarEvent,
  type LibraryBook,
} from '../data/library';

const BOOKS_KEY = 'mi-oficina-3d-books-v1';
const HIGHLIGHTS_KEY = 'mi-oficina-3d-highlights-v1';
const EVENTS_KEY = 'mi-oficina-3d-events-v1';
const FACE_URLS_KEY = 'mi-oficina-3d-face-urls-v1';

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadFaceUrls(): Record<string, string> {
  // Las URLs blob: mueren al recargar la página; no las dejamos colgadas.
  const stored = readLocal<Record<string, string>>(FACE_URLS_KEY, {});
  return Object.fromEntries(Object.entries(stored).filter(([, url]) => !url.startsWith('blob:')));
}

type LibraryState = {
  books: LibraryBook[];
  highlights: BookHighlight[];
  events: CalendarEvent[];
  faceUrls: Record<string, string>;
  loading: boolean;
  userId: string;
  signedIn: boolean;
  notice: string | null;
  syncFromCloud: () => Promise<void>;
  createBook: () => Promise<LibraryBook>;
  updateBook: (id: string, patch: Partial<LibraryBook>) => Promise<void>;
  updateBookFace: (id: string, face: BookFace, blob: Blob | null) => Promise<void>;
  deleteBook: (id: string) => Promise<void>;
  addHighlight: (highlight: Omit<BookHighlight, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  updateHighlight: (id: string, patch: Partial<BookHighlight>) => Promise<void>;
  deleteHighlight: (id: string) => Promise<void>;
  addEvent: (event: Omit<CalendarEvent, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  setNotice: (notice: string | null) => void;
};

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
  books: readLocal<LibraryBook[]>(BOOKS_KEY, []),
  highlights: readLocal<BookHighlight[]>(HIGHLIGHTS_KEY, []),
  events: readLocal<CalendarEvent[]>(EVENTS_KEY, []),
  faceUrls: loadFaceUrls(),
  loading: false,
  userId: typeof window === 'undefined' ? 'local' : localUserId(),
  signedIn: false,
  notice: supabaseConfigured
    ? null
    : 'Sin conexión a Supabase: tus libros se guardan solo en este dispositivo.',

  setNotice: (notice) => set({ notice }),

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
    const [booksRes, highlightsRes, eventsRes] = await Promise.all([
      sb.from('books').select('*').eq('user_id', user.id).order('shelf_position', { ascending: true }),
      sb.from('book_highlights').select('*').eq('user_id', user.id).order('page_number', { ascending: true }),
      sb.from('calendar_events').select('*').eq('user_id', user.id).order('event_date', { ascending: true }),
    ]);
    const books = (booksRes.data ?? []) as LibraryBook[];
    const highlights = (highlightsRes.data ?? []) as BookHighlight[];
    const events = (eventsRes.data ?? []) as CalendarEvent[];
    writeLocal(BOOKS_KEY, books);
    writeLocal(HIGHLIGHTS_KEY, highlights);
    writeLocal(EVENTS_KEY, events);
    set({ books, highlights, events, userId: user.id, signedIn: true, loading: false });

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

  createBook: async () => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const base = emptyBook(remoteId ?? get().userId);
    if (sb && remoteId) {
      const { data, error } = await sb.from('books').insert(base).select().single();
      if (error) throw error;
      const book = data as LibraryBook;
      set({ books: [...get().books, book] });
      writeLocal(BOOKS_KEY, get().books);
      return book;
    }
    set({ books: [...get().books, base] });
    writeLocal(BOOKS_KEY, get().books);
    return base;
  },

  updateBook: async (id, patch) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const current = get().books.find((book) => book.id === id);
    if (!current) return;
    const updated: LibraryBook = { ...current, ...patch, updated_at: new Date().toISOString() };
    const books = upsertLocal(get().books, updated);
    set({ books });
    writeLocal(BOOKS_KEY, books);
    if (sb && remoteId) {
      const { error } = await sb.from('books').update(patch).eq('id', id).eq('user_id', remoteId);
      if (error) get().setNotice(`No se pudo sincronizar el libro: ${error.message}`);
    }
  },

  updateBookFace: async (id, face, blob) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const book = get().books.find((item) => item.id === id);
    if (!book) return;
    const field = FACE_FIELDS[face];
    const oldPath = book[field] as string | null;
    let newPath: string | null = null;
    if (blob) {
      if (sb && remoteId) {
        newPath = await uploadBookAsset(remoteId, id, face, blob);
      } else {
        newPath = `local://${id}/${face}`;
      }
    }
    const urls = { ...get().faceUrls };
    if (blob) {
      urls[faceUrlKey(id, face)] = URL.createObjectURL(blob);
    } else {
      delete urls[faceUrlKey(id, face)];
    }
    set({ faceUrls: urls });
    writeLocal(FACE_URLS_KEY, urls);
    await get().updateBook(id, { [field]: newPath } as Partial<LibraryBook>);
    if (oldPath && oldPath !== newPath) {
      if (sb && remoteId && !oldPath.startsWith('local://')) await removeBookAsset(oldPath);
    }
  },

  deleteBook: async (id) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const book = get().books.find((item) => item.id === id);
    if (book) {
      for (const face of Object.keys(FACE_FIELDS) as BookFace[]) {
        const path = book[FACE_FIELDS[face]] as string | null;
        if (path && !path.startsWith('local://')) {
          if (sb && remoteId) await removeBookAsset(path);
        }
      }
    }
    if (sb && remoteId) {
      await sb.from('books').delete().eq('id', id).eq('user_id', remoteId);
    }
    const books = get().books.filter((item) => item.id !== id);
    const highlights = get().highlights.filter((item) => item.book_id !== id);
    const urls = { ...get().faceUrls };
    for (const key of Object.keys(urls)) if (key.startsWith(`${id}:`)) delete urls[key];
    set({ books, highlights, faceUrls: urls });
    writeLocal(BOOKS_KEY, books);
    writeLocal(HIGHLIGHTS_KEY, highlights);
    writeLocal(FACE_URLS_KEY, urls);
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
    };
    const events = [...get().events, event];
    set({ events });
    writeLocal(EVENTS_KEY, events);
    if (sb && remoteId) await sb.from('calendar_events').insert(event);
  },

  deleteEvent: async (id) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    if (sb && remoteId) await sb.from('calendar_events').delete().eq('id', id).eq('user_id', remoteId);
    const events = get().events.filter((item) => item.id !== id);
    set({ events });
    writeLocal(EVENTS_KEY, events);
  },
}));
