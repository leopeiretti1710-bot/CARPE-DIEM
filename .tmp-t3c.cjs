const fs=require('fs');
let s=fs.readFileSync('src/store/useLibraryStore.ts','utf8');

const old = `type LibraryState = {
  books: LibraryBook[];
  highlights: BookHighlight[];
  events: CalendarEvent[];
  dailyNotes: DailyNote[];
  faceUrls: Record<string, string>;
  loading: boolean;
  userId: string;
  signedIn: boolean;
  error: string | null;
  notice: string | null;
  identifyingBookId: string | null;
  lastIdentification: Record<string, IdentifyBookResult | undefined>;
  syncFromCloud: () => Promise<void>;
  createBook: () => Promise<LibraryBook>;`;
const neu = `type LibraryState = {
  books: LibraryBook[];
  highlights: BookHighlight[];
  events: CalendarEvent[];
  dailyNotes: DailyNote[];
  faceUrls: Record<string, string>;
  loading: boolean;
  userId: string;
  signedIn: boolean;
  error: string | null;
  notice: string | null;
  identifyingBookId: string | null;
  lastIdentification: Record<string, IdentifyBookResult | undefined>;
  syncFromCloud: () => Promise<void>;
  createBook: (slot?: ShelfSlot) => Promise<LibraryBook>;`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

const ins = `

function getNextFreeShelfPosition(books: LibraryBook[]): number {
  const used = new Set(books.map((b) => b.shelf_position ?? 0));
  for (let i = 0; i < SHELF_COUNT * BOOKS_PER_SHELF; i++) {
    if (!used.has(i)) return i;
  }
  return books.length;
}
`;
s = s.replace("export const useLibraryStore = create<LibraryState>((set, get) => ({", ins + "export const useLibraryStore = create<LibraryState>((set, get) => ({");
fs.writeFileSync('src/store/useLibraryStore.ts',s); console.log('ok');
