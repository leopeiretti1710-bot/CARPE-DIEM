const fs=require('fs');
let s=fs.readFileSync('src/store/useLibraryStore.ts','utf8');

const old = `import {
  emptyBook,
  FACE_FIELDS,
  localUserId,
  type BookFace,
  type BookHighlight,
  type CalendarEvent,
  type DailyNote,
  type LibraryBook,
} from '../data/library';`;
const neu = `import {
  emptyBook,
  FACE_FIELDS,
  localUserId,
  type BookFace,
  type BookHighlight,
  type CalendarEvent,
  type DailyNote,
  type LibraryBook,
} from '../data/library';

export type ShelfSlot = { shelf: number; index: number };
export const BOOKS_PER_SHELF = 8;
export const SHELF_COUNT = 2;

export function slotFromPosition(pos: number | undefined): ShelfSlot {
  const p = Number.isFinite(pos) ? Math.max(0, Math.floor(pos as number)) : 0;
  return { shelf: Math.min(SHELF_COUNT - 1, Math.floor(p / BOOKS_PER_SHELF)), index: p % BOOKS_PER_SHELF };
}
export function positionFromSlot(shelf: number, index: number): number {
  return shelf * BOOKS_PER_SHELF + index;
}
export function normalizeBookSlot(book: LibraryBook): LibraryBook {
  const slot = slotFromPosition((book as any).shelf_position ?? 0);
  return { ...book, shelf_position: positionFromSlot(slot.shelf, slot.index) };
}`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

const old2 = `  updateBook: (id: string, patch: Partial<LibraryBook>) => Promise<void>;`;
const neu2 = `  updateBook: (id: string, patch: Partial<LibraryBook>) => Promise<void>;
  moveBookToSlot: (bookId: string, shelf: number, index: number) => Promise<void>;`;
if(!s.includes(old2)) throw new Error('nf2');
s=s.replace(old2,neu2);
fs.writeFileSync('src/store/useLibraryStore.ts',s); console.log('ok');
