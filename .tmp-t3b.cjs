const fs=require('fs');
let s=fs.readFileSync('src/store/useLibraryStore.ts','utf8');

const old = `  books: (() => { const b = readLocal<LibraryBook[]>(BOOKS_KEY, []); return b; })(),`;
const neu = `  books: (() => { const b = readLocal<LibraryBook[]>(BOOKS_KEY, []); return b.map(normalizeBookSlot); })(),`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

const old2 = `    const books = (booksRes.data ?? []) as LibraryBook[];`;
const neu2 = `    const books = ((booksRes.data ?? []) as LibraryBook[]).map(normalizeBookSlot);`;
if(!s.includes(old2)) throw new Error('nf2');
s=s.replace(old2,neu2);

const old3 = `  createBook: async () => {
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
  },`;
const neu3 = `  createBook: async (slot?: ShelfSlot) => {
    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    const base = normalizeBookSlot(emptyBook(remoteId ?? get().userId));
    let shelfPos = base.shelf_position ?? 0;
    if (slot) {
      const targetPos = positionFromSlot(slot.shelf, slot.index);
      const occupied = get().books.find((b) => (b.shelf_position ?? 0) === targetPos);
      shelfPos = occupied ? getNextFreeShelfPosition(get().books) : targetPos;
    } else {
      shelfPos = getNextFreeShelfPosition(get().books);
    }
    const toCreate = { ...base, shelf_position: shelfPos };
    if (sb && remoteId) {
      const { data, error } = await sb.from('books').insert(toCreate).select().single();
      if (error) throw error;
      const book = normalizeBookSlot(data as LibraryBook);
      set({ books: [...get().books, book] });
      writeLocal(BOOKS_KEY, get().books);
      return book;
    }
    set({ books: [...get().books, toCreate] });
    writeLocal(BOOKS_KEY, get().books);
    return toCreate;
  },`;
if(!s.includes(old3)) throw new Error('nf3');
s=s.replace(old3,neu3);

fs.writeFileSync('src/store/useLibraryStore.ts',s); console.log('ok');
