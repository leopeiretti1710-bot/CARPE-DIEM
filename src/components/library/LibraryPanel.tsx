import { useEffect, useMemo, useState, type CSSProperties } from 'react';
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

  const glassPanel: CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,251,246,0.72), rgba(246,232,220,0.42))',
    border: '1px solid rgba(255,255,255,0.62)',
    boxShadow: '0 24px 60px rgba(74,52,38,0.18), inset 0 1px 0 rgba(255,255,255,0.85)',
    backdropFilter: 'blur(22px)',
    WebkitBackdropFilter: 'blur(22px)',
  };
  const glassSubtle: CSSProperties = {
    background: 'rgba(255,250,245,0.52)',
    border: '1px solid rgba(255,255,255,0.55)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7)',
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-center sm:items-end sm:justify-end">
      <div
        className="pointer-events-auto panel-scroll m-2 flex h-[min(84dvh,760px)] w-[min(500px,calc(100vw-16px))] flex-col overflow-hidden rounded-[28px] sm:m-4 sm:mt-20"
        style={glassPanel}
      >
        <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.45)' }}>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: 'rgba(201,109,82,0.10)', color: '#C96D52', border: '1px solid rgba(201,109,82,0.12)' }}>
            <BookOpen size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-semibold tracking-[-0.01em]" style={{ color: '#3B2F2A' }}>Biblioteca</h2>
            <p className="text-xs" style={{ color: '#8A7568' }}>{sourceBooks.length} {sourceBooks.length === 1 ? 'libro' : 'libros'} en tu estante</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-[1.03] active:scale-[0.98]" style={{ background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#6E5C69' }} aria-label="Cerrar biblioteca">
            <X size={18} />
          </button>
        </div>

        {!supabaseConfigured && <p className="mx-4 mt-3 rounded-2xl px-3 py-2.5 text-xs" style={{ background: 'rgba(255,244,222,0.7)', border: '1px solid rgba(235,210,160,0.5)', color: '#7A5A2E' }}>{supabaseConfigMessage}</p>}
        {notice && <p className="mx-4 mt-3 rounded-2xl px-3 py-2.5 text-xs" style={{ background: 'rgba(255,244,222,0.7)', border: '1px solid rgba(235,210,160,0.5)', color: '#7A5A2E' }}>{notice}</p>}

        <div className="px-4 pt-4">
          <div className="rounded-[22px] p-3" style={{ background: 'rgba(255,255,255,0.34)', border: '1px solid rgba(255,255,255,0.5)' }}>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#9A8478' }}>Agregar un libro</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void handleQuickScan()} className="group flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition-all hover:-translate-y-[1px]" style={{ background: 'linear-gradient(135deg, #C96D52, #D8846B)', color: '#FFF8F3', boxShadow: '0 8px 18px rgba(201,109,82,0.22)' }}>
                <Camera size={17} /> Escanear lomo
              </button>
              <button type="button" onClick={() => void handleAdd()} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-all hover:-translate-y-[1px]" style={{ ...glassSubtle, color: '#5A433A' }}>
                <Plus size={17} /> Manual
              </button>
            </div>
            <p className="mt-2 px-1 text-[11px]" style={{ color: '#8A7568' }}>Escane? el lomo para crear el libro al instante, o cargalo a mano.</p>
          </div>
        </div>

        <div className="px-4 py-3">
          <label className="flex min-h-[46px] items-center gap-2 rounded-2xl px-3" style={glassSubtle}>
            <Search size={16} style={{ color: '#A08F9B' }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por t?tulo o autor" className="w-full bg-transparent text-sm outline-none" style={{ color: '#3B2F2A' }} />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 overflow-auto px-4 pb-6 sm:grid-cols-3">
          {filtered.map((book) => {
            const thumb = faceUrls[`${book.id}:cover`] ?? faceUrls[`${book.id}:spine`];
            const isDemo = book.user_id === 'demo';
            return (
              <button key={book.id} type="button" onClick={() => !isDemo && onOpenBook(book.id)} className="group rounded-2xl p-2 text-left transition-all hover:-translate-y-0.5" style={{ background: 'rgba(255,252,248,0.55)', border: '1px solid rgba(255,255,255,0.6)', boxShadow: '0 6px 16px rgba(74,52,38,0.06)' }}>
                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl" style={{ background: 'linear-gradient(180deg, rgba(243,235,228,0.9), rgba(236,224,214,0.7))' }}>
                  {thumb ? <img src={thumb} alt={book.title} className="h-full w-full object-cover" /> : <div className="flex flex-col items-center gap-2" style={{ color: '#B39CAF' }}><BookOpen size={26} /><span className="text-[11px]">{isDemo ? 'Ejemplo' : 'Sin foto'}</span></div>}
                </div>
                <p className="mt-2 line-clamp-2 text-[13px] font-semibold" style={{ color: '#4A3846' }}>{book.title}</p>
                <p className="line-clamp-1 text-[11px]" style={{ color: '#8A7A86' }}>{book.author || 'Autor desconocido'}</p>
                <p className="mt-1 text-[10px]" style={{ color: '#A08F9B' }}>{book.page_count ? `${book.page_count} p?ginas` : 'Listo para completar'}</p>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && query.trim() && (
          <p className="px-6 pb-8 text-center text-sm" style={{ color: '#8A7A86' }}>No encontramos libros con ese nombre.</p>
        )}
      </div>
    </div>
  );
}
