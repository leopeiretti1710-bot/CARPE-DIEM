const fs=require('fs');
let s=fs.readFileSync('src/store/useLibraryStore.ts','utf8');

const old = `  updateBook: async (id, patch) => {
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
      if (error) get().setNotice(\`No se pudo sincronizar el libro: \${error.message}\`);
    }
  },`;
const neu = `  updateBook: async (id, patch) => {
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
      if (error) get().setNotice(\`No se pudo sincronizar el libro: \${error.message}\`);
    }
  },

  moveBookToSlot: async (bookId, shelf, index) => {
    const books = get().books.map(normalizeBookSlot);
    const moving = books.find((b) => b.id === bookId);
    if (!moving) return;
    const targetPos = positionFromSlot(Math.min(SHELF_COUNT - 1, Math.max(0, shelf)), Math.min(BOOKS_PER_SHELF - 1, Math.max(0, index)));
    const fromPos = moving.shelf_position ?? 0;
    if (targetPos === fromPos) return;
    const occupant = books.find((b) => b.id !== bookId && (b.shelf_position ?? 0) === targetPos);
    const prev = get().books;
    const next = books.map((b) => {
      if (b.id === bookId) return { ...b, shelf_position: targetPos, updated_at: new Date().toISOString() };
      if (occupant && b.id === occupant.id) return { ...b, shelf_position: fromPos, updated_at: new Date().toISOString() };
      return b;
    });
    set({ books: next });
    writeLocal(BOOKS_KEY, next);

    const sb = getSupabase();
    const remoteId = await getCurrentUserId();
    if (sb && remoteId) {
      const { error: e1 } = await sb.from('books').update({ shelf_position: targetPos }).eq('id', bookId).eq('user_id', remoteId);
      let e2: { message?: string } | null = null;
      if (occupant) {
        const r = await sb.from('books').update({ shelf_position: fromPos }).eq('id', occupant.id).eq('user_id', remoteId);
        e2 = r.error;
      }
      if (e1 || e2) {
        set({ books: prev, notice: 'No se pudo sincronizar la posición del libro. Se revirtió el cambio.' });
        writeLocal(BOOKS_KEY, prev);
      }
    }
  },`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);
fs.writeFileSync('src/store/useLibraryStore.ts',s); console.log('ok');
