const fs=require('fs');
let s=fs.readFileSync('src/store/useLibraryStore.ts','utf8');
const old=`import {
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
const FACE_URLS_KEY = 'mi-oficina-3d-face-urls-v1';`;
const neu=`import {
  emptyBook,
  FACE_FIELDS,
  localUserId,
  type BookFace,
  type BookHighlight,
  type CalendarEvent,
  type DailyNote,
  type LibraryBook,
} from '../data/library';

const BOOKS_KEY = 'mi-oficina-3d-books-v1';
const HIGHLIGHTS_KEY = 'mi-oficina-3d-highlights-v1';
const EVENTS_KEY = 'mi-oficina-3d-events-v1';
const DAILY_NOTES_KEY = 'mi-oficina-3d-daily-notes-v1';
const FACE_URLS_KEY = 'mi-oficina-3d-face-urls-v1';`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

s=s.replace(
`  events: CalendarEvent[];`,
`  events: CalendarEvent[];
  dailyNotes: DailyNote[];`
);
s=s.replace(
`  addEvent: (event: Omit<CalendarEvent, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;`,
`  addEvent: (event: Omit<CalendarEvent, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<void>;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  upsertDailyNote: (noteDate: string, patch: Partial<Pick<DailyNote, 'priorities' | 'summary_note'>>) => Promise<void>;`
);
s=s.replace(
`  events: readLocal<CalendarEvent[]>(EVENTS_KEY, []),`,
`  events: readLocal<CalendarEvent[]>(EVENTS_KEY, []),
  dailyNotes: readLocal<DailyNote[]>(DAILY_NOTES_KEY, []),`
);
s=s.replace(
`    const [booksRes, highlightsRes, eventsRes] = await Promise.all([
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
    set({ books, highlights, events, userId: user.id, signedIn: true, loading: false });`,
`    const [booksRes, highlightsRes, eventsRes, notesRes] = await Promise.all([
      sb.from('books').select('*').eq('user_id', user.id).order('shelf_position', { ascending: true }),
      sb.from('book_highlights').select('*').eq('user_id', user.id).order('page_number', { ascending: true }),
      sb.from('calendar_events').select('*').eq('user_id', user.id).order('event_date', { ascending: true }),
      sb.from('daily_notes').select('*').eq('user_id', user.id),
    ]);
    const books = (booksRes.data ?? []) as LibraryBook[];
    const highlights = (highlightsRes.data ?? []) as BookHighlight[];
    const events = (eventsRes.data ?? []) as CalendarEvent[];
    const dailyNotes = (notesRes.data ?? []) as DailyNote[];
    writeLocal(BOOKS_KEY, books);
    writeLocal(HIGHLIGHTS_KEY, highlights);
    writeLocal(EVENTS_KEY, events);
    writeLocal(DAILY_NOTES_KEY, dailyNotes);
    set({ books, highlights, events, dailyNotes, userId: user.id, signedIn: true, loading: false });`
);
s=s.replace(
`  addEvent: async (input) => {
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
}));`,
`  addEvent: async (input) => {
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
}));`
);
fs.writeFileSync('src/store/useLibraryStore.ts', s);
console.log('ok');
