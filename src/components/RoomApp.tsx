import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarDays } from 'lucide-react';
import { RadialWheelMenu } from './hud/RadialWheelMenu';
import { getCurrentUserId } from '../lib/supabase';
import { useRoomStore, getThemeBackground } from '../store/useRoomStore';
import { useLibraryStore, type ShelfSlot } from '../store/useLibraryStore';
import { addMonths, localDateKey } from '../lib/calendarTexture';
import type { BookFace } from '../data/library';
import type { ShopTab } from './hud/FurnitureShopModal';

const RoomCanvas = lazy(() => import('./scene/RoomCanvas').then((m) => ({ default: m.RoomCanvas })));
const FurnitureShopModal = lazy(() => import('./hud/FurnitureShopModal').then((m) => ({ default: m.FurnitureShopModal })));
const BookInspector3D = lazy(() => import('./library/BookInspector3D').then((m) => ({ default: m.BookInspector3D })));
const BookFaceScanner = lazy(() => import('./library/BookFaceScanner').then((m) => ({ default: m.BookFaceScanner })));
const AuthPanel = lazy(() => import('./auth/AuthPanel').then((m) => ({ default: m.AuthPanel })));
const OnboardingTutorial = lazy(() => import('./hud/OnboardingTutorial').then((m) => ({ default: m.OnboardingTutorial })));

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
  const [shopTab, setShopTab] = useState<ShopTab>('todo');
  const [inspectorId, setInspectorId] = useState<string | null>(null);
  // bookId null = libro nuevo: recién se crea cuando se confirma una captura válida.
  const [scanner, setScanner] = useState<{ bookId: string | null; face: BookFace; slot?: ShelfSlot } | null>(null);
  const [onboardingKey, setOnboardingKey] = useState<string | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [tutorialForceStep, setTutorialForceStep] = useState<number | null>(null);
  const lastCalendarNavRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });


  const books = useLibraryStore((s) => s.books);
  const identifyingBookId = useLibraryStore((s) => s.identifyingBookId);
  const updateBookFace = useLibraryStore((s) => s.updateBookFace);
  const identifyBook = useLibraryStore((s) => s.identifyBook);
  const setLibraryNotice = useLibraryStore((s) => s.setNotice);
  const deleteError = useLibraryStore((s) => s.deleteError);
  const clearDeleteError = useLibraryStore((s) => s.clearDeleteError);

  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);

  useEffect(() => { document.body.style.backgroundColor = bg; }, [bg]);
  useEffect(() => { void syncFromCloud(); }, [syncFromCloud]);
  useEffect(() => {
    let cancelled = false;
    const resolveKey = (uid: string | null) => {
      if (cancelled) return;
      const key = `carpe-diem:onboarding:v1:${uid || 'guest'}`;
      let done = false;
      try { done = window.localStorage.getItem(key) === 'done'; } catch { done = false; }
      setOnboardingKey(key);
      setOnboardingDone(done);
    };
    void getCurrentUserId().then(resolveKey).catch(() => resolveKey(null));
    return () => { cancelled = true; };
  }, [panel, inspectorId, shopOpen, scanner, focusMode]);
  useEffect(() => {
    const openBook = (e: Event) => {
      const { bookId } = (e as CustomEvent<{bookId:string}>).detail || {};
      if (!bookId) return;
      setInspectorId(bookId);
      setFocusMode('libro');
    };
    const openScanner = (e: Event) => {
      const d = (e as CustomEvent<{ bookId?: string; face?: BookFace; slot?: ShelfSlot }>).detail;
      if (!d) return;
      setScanner({ bookId: d.bookId ?? null, face: d.face ?? 'spine', slot: d.slot });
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
      if (id === 'cal-today') {
        const today = localDateKey();
        st.setCalendarViewMonth(today.slice(0, 7));
        st.setCalendarCursor(today);
        st.setCalendarView('month');
      } else if (id === 'cal-prev' || id === 'cal-next') {
        // Un solo avance por gesto: ignoramos disparos duplicados del mismo botón.
        const now = performance.now();
        if (lastCalendarNavRef.current.id === id && now - lastCalendarNavRef.current.time < 250) return;
        lastCalendarNavRef.current = { id, time: now };
        const nextMonth = addMonths(curMonth, id === 'cal-next' ? 1 : -1);
        const [nextYear, nextMonthNum] = nextMonth.split('-').map(Number);
        const dayNum = Math.min(Number(st.calendarCursor.slice(8, 10)) || 1, new Date(nextYear, nextMonthNum, 0).getDate());
        st.setCalendarViewMonth(nextMonth);
        st.setCalendarCursor(`${nextMonth}-${String(dayNum).padStart(2, '0')}`);
        st.setCalendarView('month');
      } else if (id === 'cal-add') {
        const today = localDateKey();
        st.setCalendarViewMonth(today.slice(0, 7));
        st.setCalendarCursor(today);
        st.setCalendarDayMode('quick');
        st.setCalendarView('day');
      } else if (id === 'cal-plan') {
        const today = localDateKey();
        st.setCalendarViewMonth(today.slice(0, 7));
        st.setCalendarCursor(today);
        st.setCalendarDayMode('plan');
        st.setCalendarView('day');
      } else if (id === 'open-day') {
        st.setCalendarView('day');
      } else if (id === 'lib-add') {
        void (async () => {
          const book = await useLibraryStore.getState().createBook();
          setInspectorId(book.id);
          setFocusMode('libro');
        })();
      } else if (id === 'lib-scan') {
        // Todavía no hay libro: se crea solo si se confirma una captura válida.
        setScanner({ bookId: null, face: 'spine' });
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

  const openShop = useCallback((tab: ShopTab = 'todo') => {
    setPanel(null);
    setShopTab(tab);
    setShopOpen(true);
  }, []);

  const finishTutorial = useCallback(() => {
    if (onboardingKey) {
      try { window.localStorage.setItem(onboardingKey, 'done'); } catch { /* noop */ }
    }
    setOnboardingDone(true);
    setTutorialForceStep(null);
  }, [onboardingKey]);

  const openTutorial = useCallback(() => {
    setPanel(null);
    setTutorialForceStep(1);
  }, []);

  const showTutorial = !!onboardingKey && (tutorialForceStep !== null || !onboardingDone)
    && !shopOpen && !inspectorId && !scanner && panel === null && focusMode === 'none';

  const closeScanner = useCallback(() => {
    setScanner(null);
    setFocusMode('biblioteca');
  }, [setFocusMode]);

  const closeInspector = useCallback(() => {
    setInspectorId(null);
    setFocusMode('biblioteca');
  }, [setFocusMode]);

  const closeTop = useCallback(() => {
    if (showTutorial) { finishTutorial(); return; }
    if (scanner) closeScanner();
    else if (inspectorId) closeInspector();
    else if (shopOpen) setShopOpen(false);
    else if (panel) setPanel(null);
    else if (useRoomStore.getState().focusMode !== 'none') useRoomStore.getState().setFocusMode('none');
    else {
      const store = useRoomStore.getState();
      if (store.ghost) store.cancelPlacement();
      else if (store.selectedId) store.selectItem(null);
    }
  }, [scanner, inspectorId, panel, shopOpen, showTutorial, finishTutorial, closeScanner, closeInspector]);



  const commitCapture = useCallback(
    async (blob: Blob, identify: boolean) => {
      if (!scanner) throw new Error('No hay una captura activa. Probá de nuevo.');
      try {
        if (!scanner.bookId) {
          // Libro nuevo: se crea primero (local + sync best-effort) y se abre el inspector.
          const book = await useLibraryStore.getState().createBookWithFace(scanner.slot, scanner.face, blob);
          setInspectorId(book.id);
          setFocusMode('libro');
          setLibraryNotice('Foto guardada correctamente.');
          // Identificación en segundo plano: el inspector ya está abierto con el libro nuevo.
          void identifyBook(book.id, blob, scanner.face);
          return;
        }
        await updateBookFace(scanner.bookId, scanner.face, blob);
        setLibraryNotice('Foto guardada correctamente.');
        if (identify) {
          setInspectorId(scanner.bookId);
          setFocusMode('libro');
          void identifyBook(scanner.bookId, blob, scanner.face);
        } else if (!inspectorId) {
          setInspectorId(scanner.bookId);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo guardar la foto.';
        setLibraryNotice('No se pudo guardar la foto: ' + message);
        throw err;
      }
    },
    [scanner, updateBookFace, identifyBook, setFocusMode, setLibraryNotice, inspectorId],
  );

  if (!webglOk) {
    return <FriendlyFallback title="WebGL no está disponible" />;
  }

  const inspectorBook = books.find((book) => book.id === inspectorId);


  return (
    <ErrorBoundary>
      <div className="relative h-[100dvh] w-full overflow-hidden" style={{ backgroundColor: bg }}>
        <KeyboardHandler onEscape={closeTop} />
        <div className="absolute inset-0">
          <Suspense fallback={<div className="h-full w-full" style={{ backgroundColor: bg }} />}>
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
          </Suspense>
        </div>

        {focusMode === 'none' && !inspectorBook && !scanner && !shopOpen && !panel && !ghost && (
          <div
            className="top-safe pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2.5 rounded-2xl border border-[#D9CBB8] bg-[#FAF4EC] px-2.5 py-2 sm:left-4 sm:top-4 sm:px-3"
            style={{ boxShadow: '0 2px 0 #CBBBA6' }}
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3E4D0] text-[#3B2F2A]">
              <CalendarDays size={19} strokeWidth={1.9} />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[#FAF4EC] bg-[#C96D52]" />
            </div>
            <div className="leading-tight">
              <p className="text-[13px] font-bold text-[#3B2F2A] sm:text-sm">Carpe diem</p>
              <p className="text-[10px] text-[#6D5D56] sm:text-[11px]">Aprovecha el día</p>
            </div>
          </div>
        )}

        <Suspense fallback={null}>
          {panel === 'cuenta' && <AuthPanel onClose={() => setPanel(null)} onOpenTutorial={openTutorial} />}
          {inspectorBook && (
            <BookInspector3D
              book={inspectorBook}
              onClose={closeInspector}
              onScanFace={(face) => setScanner({ bookId: inspectorBook.id, face })}
            />
          )}

          {scanner && (
            <BookFaceScanner
              face={scanner.face}
              newBook={!scanner.bookId}
              onFaceChange={(nextFace) => setScanner((prev) => (prev ? { ...prev, face: nextFace } : prev))}
              onClose={closeScanner}
              onCapture={(blob) => commitCapture(blob, false)}
              onCaptureAndIdentify={(blob) => commitCapture(blob, true)}
            />
          )}

          {shopOpen && <FurnitureShopModal initialTab={shopTab} onClose={() => setShopOpen(false)} />}
        </Suspense>

        {deleteError && (
          <div role="alert" className="top-safe pointer-events-auto absolute left-1/2 top-3 z-[120] flex max-w-[min(92vw,440px)] -translate-x-1/2 items-start gap-2 rounded-2xl border border-red-400 bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-lg">
            <span className="flex-1">{deleteError}</span>
            <button type="button" onClick={clearDeleteError} aria-label="Cerrar aviso" className="min-h-[44px] min-w-[28px] text-lg leading-none text-white">×</button>
          </div>
        )}

        {identifyingBookId && !scanner && (
          <div
            className="top-safe pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-semibold shadow-lg"
            style={{ backgroundColor: '#FAF4EC', border: '1px solid #D9CBB8', color: '#5A433A' }}
            role="status"
          >
            Identificando libro...
          </div>
        )}

        {!inspectorBook && !scanner && (
          <RadialWheelMenu
            onOpenLibrary={() => { setFocusMode('biblioteca'); setPanel(null); }}
            onOpenCalendar={() => { setFocusMode('calendario'); useRoomStore.getState().setCalendarView('month'); setPanel(null); }}
            onOpenAccount={() => { setPanel((p) => p === 'cuenta' ? null : 'cuenta'); }}
            onOpenShop={() => openShop('todo')}
            onOpenSurfaces={() => openShop('superficies')}
            onOpenStyles={() => openShop('estilos-biblioteca')}
            hidden={shopOpen}
          />
        )}
        {/* Dial se oculta/desvanece mientras la tienda está abierta para no asomar detrás. */}
        {showTutorial && (
          <Suspense fallback={null}>
            <OnboardingTutorial
              key={tutorialForceStep ?? 'auto'}
              initialStep={tutorialForceStep ?? 1}
              onFinish={finishTutorial}
            />
          </Suspense>
        )}
      </div>
    </ErrorBoundary>
  );
}
