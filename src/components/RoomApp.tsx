import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { RoomCanvas } from './scene/RoomCanvas';
import { RadialWheelMenu } from './hud/RadialWheelMenu';
import { FurnitureShopModal } from './hud/FurnitureShopModal';
import { BookInspector3D } from './library/BookInspector3D';
import { BookFaceScanner } from './library/BookFaceScanner';
import { AuthPanel } from './auth/AuthPanel';
import { useRoomStore, getThemeBackground } from '../store/useRoomStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { BookFace } from '../data/library';

type BoundaryProps = { children: ReactNode };
type BoundaryState = { hasError: boolean; message: string };
type Panel = 'biblioteca' | 'calendario' | 'cuenta' | null;

class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const message = error instanceof Error ? error.message : 'Error desconocido al renderizar la escena.';
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return <FriendlyFallback title="Ocurrió un problema al cargar la habitación" detail={this.state.message} />;
    }
    return this.props.children;
  }
}

function FriendlyFallback({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#F6EEF4] p-8">
      <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4DFF5] text-2xl">
          🌙
        </div>
        <h1 className="text-xl font-semibold text-[#5C4A58]">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#7A6A76]">
          {detail ||
            'Tu navegador no pudo inicializar WebGL. Probá actualizar la página, habilitar la aceleración por hardware o abrir la app en un navegador compatible.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-[#92E9E3] px-4 py-2 text-sm font-semibold text-[#1F5C58] hover:bg-[#7EDDD6]"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function KeyboardHandler({ onEscape }: { onEscape: () => void }) {
  const mode = useRoomStore((s) => s.mode);
  const ghost = useRoomStore((s) => s.ghost);
  const rotateGhost = useRoomStore((s) => s.rotateGhost);
  const rotateSelected = useRoomStore((s) => s.rotateSelected);
  const cancelPlacement = useRoomStore((s) => s.cancelPlacement);
  const selectItem = useRoomStore((s) => s.selectItem);
  const selectedId = useRoomStore((s) => s.selectedId);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onEscape();
        return;
      }
      if (mode !== 'editar') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (ghost) rotateGhost();
        else if (selectedId) rotateSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, ghost, rotateGhost, rotateSelected, cancelPlacement, selectItem, selectedId, onEscape]);

  return null;
}

export default function RoomApp() {
  const lightTheme = useRoomStore((s) => s.lightTheme);
  const focusMode = useRoomStore((s) => s.focusMode);
  const ghost = useRoomStore((s) => s.ghost);
  const setFocusMode = useRoomStore((s) => s.setFocusMode);
  const bg = getThemeBackground(lightTheme);
  const webglOk = typeof window !== 'undefined' ? isWebGLAvailable() : true;

  const [panel, setPanel] = useState<Panel>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [inspectorId, setInspectorId] = useState<string | null>(null);
  const [scanner, setScanner] = useState<{ bookId: string; face: BookFace } | null>(null);


  const books = useLibraryStore((s) => s.books);
  const updateBookFace = useLibraryStore((s) => s.updateBookFace);
  const identifyBook = useLibraryStore((s) => s.identifyBook);
  const setLibraryNotice = useLibraryStore((s) => s.setNotice);

  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);

  useEffect(() => { document.body.style.backgroundColor = bg; }, [bg]);
  useEffect(() => { void syncFromCloud(); }, [syncFromCloud]);
  useEffect(() => {
    const openBook = (e: Event) => {
      const { bookId } = (e as CustomEvent<{bookId:string}>).detail || {};
      if (!bookId) return;
      setInspectorId(bookId);
      setFocusMode('libro');
    };
    const openScanner = (e: Event) => {
      const d = (e as CustomEvent<{bookId:string; face:'spine'|'cover'}>).detail;
      if (!d?.bookId) return;
      setScanner({ bookId: d.bookId, face: d.face || 'spine' });
    };
    window.addEventListener('open-book', openBook as EventListener);
    window.addEventListener('open-book-scanner', openScanner as EventListener);
    return () => {
      window.removeEventListener('open-book', openBook as EventListener);
      window.removeEventListener('open-book-scanner', openScanner as EventListener);
    };
  }, [setFocusMode]);

  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = useRoomStore.getState();
      const curMonth = st.calendarViewMonth;
      const [y, m] = curMonth.split('-').map(Number);
      if (id === 'cal-today') {
        const d = new Date();
        const today = d.toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('month');
      } else if (id === 'cal-prev' || id === 'cal-next') {
        const delta = id === 'cal-next' ? 1 : -1;
        const nd = new Date(y, (m - 1) + delta, 1);
        const nextMonth = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2,'0')}`;
        st.setCalendarViewMonth(nextMonth);
        const dayNum = Math.min(Number(st.calendarCursor.slice(8,10)) || 1, new Date(nd.getFullYear(), nd.getMonth()+1, 0).getDate());
        st.setCalendarCursor(`${nextMonth}-${String(dayNum).padStart(2,'0')}`);
        st.setCalendarView('month');
      } else if (id === 'cal-add') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarDayMode('quick');
        st.setCalendarView('day');
      } else if (id === 'cal-plan') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarDayMode('plan');
        st.setCalendarView('day');
      } else if (id === 'open-day') {
        st.setCalendarView('day');
      } else if (id === 'lib-add') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setInspectorId(b.id); setFocusMode('libro'); })();
      } else if (id === 'lib-scan') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setScanner({bookId:b.id, face:'spine'}); })();
      } else if (id === 'book-faces' || id === 'book-notes' || id === 'book-frags' || id === 'book-settings') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: id }));
      } else if (id === 'book-mode') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: 'book-mode' }));
      } else if (id === 'lib-search') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'search' }));
      } else if (id === 'lib-filter') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'filter' }));
      }
    };
    window.addEventListener('calendar-action', handler);
    window.addEventListener('library-action', handler);
    return () => { window.removeEventListener('calendar-action', handler); window.removeEventListener('library-action', handler); };
  }, [setFocusMode]);

  const closeTop = useCallback(() => {
    if (scanner) setScanner(null);
    else if (inspectorId) setInspectorId(null);
    else if (shopOpen) setShopOpen(false);
    else if (panel) setPanel(null);
    else if (useRoomStore.getState().focusMode !== 'none') useRoomStore.getState().setFocusMode('none');
    else {
      const store = useRoomStore.getState();
      if (store.ghost) store.cancelPlacement();
      else if (store.selectedId) store.selectItem(null);
    }
  }, [scanner, inspectorId, panel, shopOpen]);



  const handleCapture = useCallback(
    async (blob: Blob) => {
      if (!scanner) return;
      await updateBookFace(scanner.bookId, scanner.face, blob);
      setLibraryNotice('Foto guardada correctamente.');
    },
    [scanner, updateBookFace, setLibraryNotice],
  );

  const handleCaptureAndIdentify = useCallback(
    async (blob: Blob) => {
      if (!scanner) return;
      // 1) Guardar lomo y mostrarlo ya en el libro 3D
      await updateBookFace(scanner.bookId, scanner.face, blob);
      // 2) Abrir inspector para que el usuario vea el lomo y el estado "Identificando..."
      setInspectorId(scanner.bookId);
      setFocusMode('libro');
      // 3) Identificar en segundo plano (la store maneja fallback elegante)
      void identifyBook(scanner.bookId, blob, scanner.face);
    },
    [scanner, updateBookFace, identifyBook, setFocusMode],
  );

  if (!webglOk) {
    return <FriendlyFallback title="WebGL no está disponible" />;
  }

  const inspectorBook = books.find((book) => book.id === inspectorId);


  return (
    <ErrorBoundary>
      <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: bg }}>
        <KeyboardHandler onEscape={closeTop} />
        <div className="absolute inset-0">
          <RoomCanvas
            onOpenLibrary={() => {
              setFocusMode('biblioteca');
              setPanel(null);
            }}
            onOpenCalendar={() => {
              setFocusMode('calendario');
              setPanel(null);
            }}
          />
        </div>

        {focusMode === 'none' && !inspectorBook && !scanner && !shopOpen && !panel && !ghost && (
          <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-2xl bg-white/72 px-3 py-2 shadow-sm backdrop-blur">
            <p className="text-sm font-semibold text-[#6A5666]">Mi oficina 3D</p>
            <p className="text-[11px] text-[#8A7A86]">Tu rincón, a tu ritmo.</p>
          </div>
        )}

        {panel === 'cuenta' && <AuthPanel onClose={() => setPanel(null)} />}
        {inspectorBook && (
          <BookInspector3D
            book={inspectorBook}
            onClose={() => setInspectorId(null)}
            onScanFace={(face) => setScanner({ bookId: inspectorBook.id, face })}
          />
        )}

        {scanner && (
          <BookFaceScanner
            face={scanner.face}
            onClose={() => setScanner(null)}
            onCapture={async (blob) => {
              await handleCapture(blob);
              // Si no es lomo (o no hubo identify), dejamos el inspector abierto si ya estaba.
              if (!inspectorId) setInspectorId(scanner.bookId);
            }}
            onCaptureAndIdentify={handleCaptureAndIdentify}
          />
        )}

        {shopOpen && <FurnitureShopModal onClose={() => setShopOpen(false)} />}

        {!inspectorBook && !scanner && !shopOpen && (
          <RadialWheelMenu
            onOpenLibrary={() => { setFocusMode('biblioteca'); setPanel(null); }}
            onOpenCalendar={() => { setFocusMode('calendario'); useRoomStore.getState().setCalendarView('month'); setPanel(null); }}
            onOpenAccount={() => { setPanel((p) => p === 'cuenta' ? null : 'cuenta'); }}
            onOpenShop={() => { setPanel(null); setShopOpen(true); }}
          />
        )}
        {/* Menu also available when panel open? keep hidden to avoid overlap; panel has close */}
      </div>
    </ErrorBoundary>
  );
}
