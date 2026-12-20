import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Camera, Plus, Search, X } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';
import { supabaseConfigMessage, supabaseConfigured } from '../../lib/supabase';
import { emptyBook, type LibraryBook } from '../../data/library';

type Props = {
  onOpenBook: (bookId: string) => void;
  onScanSpine: (bookId: string) => void;
  onClose: () => void;
  focus?: boolean;
};

const DEMO_BOOKS: LibraryBook[] = [
  { ...emptyBook('demo'), id: 'demo-1', title: 'La casa luminosa', author: 'Ana F. R?os', status: 'leyendo', display_mode: 'spine', shelf_position: 0 },
  { ...emptyBook('demo'), id: 'demo-2', title: 'Taller de cer?mica', author: 'M. Soler', status: 'por_leer', display_mode: 'spine', shelf_position: 1 },
  { ...emptyBook('demo'), id: 'demo-3', title: 'Diario de viaje', author: 'L. Pereyra', status: 'leido', display_mode: 'spine', shelf_position: 2 },
  { ...emptyBook('demo'), id: 'demo-4', title: 'Cocina de estaci?n', author: 'J. Molina', status: 'por_leer', display_mode: 'spine', shelf_position: 3 },
];

export function LibraryPanel({ onOpenBook, onScanSpine, onClose }: Props) {
  const [query, setQuery] = useState('');
  const books = useLibraryStore((s) => s.books);
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const notice = useLibraryStore((s) => s.notice);
  const createBook = useLibraryStore((s) => s.createBook);
  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);

  useEffect(() => { void syncFromCloud(); }, [syncFromCloud]);

  const sourceBooks = books.length > 0 ? books : DEMO_BOOKS;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...sourceBooks].sort((a, b) => a.shelf_position - b.shelf_position);
    if (!q) return list;
    return list.filter((book) => book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q));
  }, [sourceBooks, query]);

  const handleAdd = async () => { const book = await createBook(); onOpenBook(book.id); };
  const handleQuickScan = async () => { const book = await createBook(); onScanSpine(book.id); };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-end">
      <div className="pointer-events-auto panel-scroll m-2 flex h-[min(82dvh,760px)] w-[min(480px,calc(100vw-16px))] flex-col overflow-hidden rounded-3xl bg-[#F9F4F8]/97 shadow-2xl sm:m-4 sm:mt-20">
        <div className="flex items-center gap-2 border-b border-[#EADDE9] px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F7F5] text-[#2F6F6A]">
            <BookOpen size={21} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#4A3846]">Biblioteca 3D</h2>
            <p className="text-xs text-[#8A7A86]">{sourceBooks.length} {sourceBooks.length === 1 ? 'libro' : 'libros'} en tu estante</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6E5C69]" aria-label="Cerrar biblioteca">
            <X size={19} />
          </button>
        </div>

        {!supabaseConfigured && <p className="mx-4 mt-3 rounded-xl bg-[#FFF4DE] px-3 py-2 text-xs text-[#7A5A2E]">{supabaseConfigMessage}</p>}
        {notice && <p className="mx-4 mt-3 rounded-xl bg-[#FFF4DE] px-3 py-2 text-xs text-[#7A5A2E]">{notice}</p>}

        <div className="flex gap-2 px-4 py-3">
          <label className="flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-sm">
            <Search size={17} className="text-[#A08F9B]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por t?tulo o autor" className="w-full bg-transparent text-sm outline-none" />
          </label>
          <button type="button" onClick={() => void handleQuickScan()} className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#E6F3D9] px-3 text-sm font-semibold text-[#4D6A40]">
            <Camera size={17} /> <span className="hidden sm:inline">Escanear</span>
          </button>
          <button type="button" onClick={() => void handleAdd()} className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#F3DFF2] px-3 text-sm font-semibold text-[#6A4E63]">
            <Plus size={17} /> <span className="hidden sm:inline">Agregar</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 px-4 pb-6 sm:grid-cols-3">
          {filtered.map((book) => {
            const thumb = faceUrls[`${book.id}:cover`] ?? faceUrls[`${book.id}:spine`];
            const isDemo = book.user_id === 'demo';
            return (
              <button key={book.id} type="button" onClick={() => !isDemo && onOpenBook(book.id)} className="group rounded-2xl bg-white p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-[#F3EDF2]">
                  {thumb ? <img src={thumb} alt={book.title} className="h-full w-full object-cover" /> : <div className="flex flex-col items-center gap-2 text-[#B39CAF]"><BookOpen size={28} /><span className="text-[11px]">{isDemo ? 'Ejemplo' : 'Sin foto'}</span></div>}
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-semibold text-[#4A3846]">{book.title}</p>
                <p className="line-clamp-1 text-xs text-[#8A7A86]">{book.author}</p>
                <p className="mt-1 text-[11px] text-[#A08F9B]">{book.page_count ? `${book.page_count} p?ginas` : 'Sin p?ginas'}</p>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && query.trim() && (
          <p className="px-6 pb-8 text-center text-sm text-[#8A7A86]">No encontramos libros con ese nombre.</p>
        )}
      </div>
    </div>
  );
}
