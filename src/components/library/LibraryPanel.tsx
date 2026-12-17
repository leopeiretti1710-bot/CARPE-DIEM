import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Camera, Plus, Search, X } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';
import { supabaseConfigMessage, supabaseConfigured } from '../../lib/supabase';

type Props = {
  onOpenBook: (bookId: string) => void;
  onScanSpine: (bookId: string) => void;
  onClose: () => void;
  focus?: boolean;
};

export function LibraryPanel({ onOpenBook, onScanSpine, onClose, focus = false }: Props) {
  const [query, setQuery] = useState('');
  const books = useLibraryStore((s) => s.books);
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const notice = useLibraryStore((s) => s.notice);
  const createBook = useLibraryStore((s) => s.createBook);
  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);

  useEffect(() => {
    void syncFromCloud();
  }, [syncFromCloud]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...books].sort((a, b) => a.shelf_position - b.shelf_position);
    if (!q) return list;
    return list.filter(
      (book) =>
        book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q),
    );
  }, [books, query]);

  const handleAdd = async () => {
    const book = await createBook();
    onOpenBook(book.id);
  };

  const handleQuickScan = async () => {
    const book = await createBook();
    onScanSpine(book.id);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/45 sm:items-center">
      <div
        className={`sheet-safe flex w-full flex-col overflow-hidden rounded-t-3xl bg-[#F9F4F8] shadow-2xl sm:rounded-3xl ${
          focus ? 'h-[100dvh] max-w-3xl sm:h-[92dvh]' : 'h-[86dvh] max-w-2xl sm:h-[80dvh]'
        }`}
      >
        <div className="flex items-center gap-2 border-b border-[#EADDE9] px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F7F5] text-[#2F6F6A]">
            <BookOpen size={21} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#4A3846]">Biblioteca 3D</h2>
            <p className="text-xs text-[#8A7A86]">
              {books.length} {books.length === 1 ? 'libro' : 'libros'} en tu estante
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6E5C69]"
            aria-label="Cerrar biblioteca"
          >
            <X size={19} />
          </button>
        </div>

        {!supabaseConfigured && (
          <p className="mx-4 mt-3 rounded-xl bg-[#FFF4DE] px-3 py-2 text-xs text-[#7A5A2E]">
            {supabaseConfigMessage}
          </p>
        )}
        {notice && <p className="mx-4 mt-3 rounded-xl bg-[#FFF4DE] px-3 py-2 text-xs text-[#7A5A2E]">{notice}</p>}

        <div className="flex gap-2 px-4 py-3">
          <label className="flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-sm">
            <Search size={17} className="text-[#A08F9B]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título o autor"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleQuickScan()}
            className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#FFD84D] px-3 text-sm font-bold text-[#2A2200]"
          >
            <Camera size={17} /> Escanear lomo
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => void handleAdd()}
              className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D9C7D8] bg-white text-[#7B6875]"
            >
              <Plus size={28} />
              <span className="text-sm font-semibold">Agregar libro</span>
              <span className="text-[11px] text-[#A08F9B]">Crear manual</span>
            </button>
            {filtered.map((book) => {
              const cover = faceUrls[`${book.id}:cover`] ?? faceUrls[`${book.id}:spine`];
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onOpenBook(book.id)}
                  className="overflow-hidden rounded-2xl bg-white text-left shadow-sm transition-transform active:scale-[0.98]"
                >
                  <div
                    className="flex h-24 items-center justify-center overflow-hidden"
                    style={{ background: cover ? undefined : 'linear-gradient(135deg,#E8A45D,#D98C50)' }}
                  >
                    {cover ? (
                      <img src={cover} alt={`Portada de ${book.title}`} className="h-full w-full object-cover" />
                    ) : (
                      <span className="px-2 text-center text-xs font-bold text-white">{book.title}</span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-bold text-[#4A3846]">{book.title}</p>
                    <p className="truncate text-[11px] text-[#8A7A86]">{book.author}</p>
                    <p className="mt-1 text-[10px] font-semibold text-[#2F6F6A]">
                      {book.page_count ? `${book.page_count} páginas` : 'Sin páginas'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <p className="mt-6 text-center text-sm text-[#9A8793]">No encontramos libros con ese nombre.</p>
          )}
        </div>
      </div>
    </div>
  );
}
