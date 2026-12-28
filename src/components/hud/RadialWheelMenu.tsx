import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Package,
  Paintbrush,
  Palette,
  Pencil,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  SunMoon,
  Trash2,
  Move,
  UserRound,
  X,
  Check,
  Plus,
  Search,
  Filter,
} from 'lucide-react';
import { CATALOG, CATALOG_BY_ID, type CatalogItem } from '../../data/catalog';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';
import { Mp3ClickWheel } from './Mp3ClickWheel';

type Props = {
  onOpenLibrary: () => void;
  onOpenCalendar: () => void;
  onOpenAccount: () => void;
  onOpenShop: () => void;
  onOpenSurfaces: () => void;
  onOpenStyles: () => void;
  hidden?: boolean;
};

type RootId = 'tienda' | 'editar' | 'biblioteca' | 'calendario' | 'cuenta';
type MenuItem = {
  id: string;
  label: string;
  icon: any;
  kind: 'root' | 'action' | 'theme' | 'subcategory' | 'catalog' | 'color' | 'hand';
  thumb?: string;
  tint?: string | null;
};

const THEME_LABEL: Record<LightTheme, string> = { dia: 'Día', tarde: 'Tarde', noche: 'Noche' };
const CAT_LABEL: Record<CatalogItem['categoria'], string> = {
  funcionales: 'Funcionales',
  mobiliario: 'Mobiliario',
  escritorio: 'Escritorio',
  pared: 'Pared',
  decoracion: 'Decoración',
};

function shortestDelta(from: number, to: number) {
  let d = to - from;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function RadialWheelMenu({ onOpenLibrary, onOpenCalendar, onOpenAccount, onOpenShop, onOpenSurfaces, onOpenStyles, hidden = false }: Props) {
  const [open, setOpen] = useState(false);
  // Sincronizamos el primer render en cliente para no mostrar el radial de escritorio en móvil.
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 767px)').matches,
  );
  const [mobileIndex, setMobileIndex] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(max-width: 767px)');
    const apply = () => setIsMobile(mql.matches);
    apply();
    mql.addEventListener?.('change', apply);
    return () => mql.removeEventListener?.('change', apply);
  }, []);
  const [level, setLevel] = useState<'root' | 'edit' | 'category' | 'theme' | 'account' | 'color'>('root');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CatalogItem['categoria'] | null>(null);
  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ pointerId: number; startAngle: number; startRotation: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const ringRef = useRef<HTMLDivElement | null>(null);

  const menuHand = useRoomStore((s) => s.menuHand);
  const setMenuHand = useRoomStore((s) => s.setMenuHand);
  const mode = useRoomStore((s) => s.mode);
  const setMode = useRoomStore((s) => s.setMode);
  const focusMode = useRoomStore((s) => s.focusMode);
  const setFocusMode = useRoomStore((s) => s.setFocusMode);
  const ghost = useRoomStore((s) => s.ghost);
  const pickCatalogItem = useRoomStore((s) => s.pickCatalogItem);
  const selectedId = useRoomStore((s) => s.selectedId);
  const items = useRoomStore((s) => s.items);
  const startMoveSelected = useRoomStore((s) => s.startMoveSelected);
  const rotateSelected = useRoomStore((s) => s.rotateSelected);
  const removeSelected = useRoomStore((s) => s.removeSelected);
  const setSelectedColor = useRoomStore((s) => s.setSelectedColor);
  const resetRoom = useRoomStore((s) => s.resetRoom);
  const setLightTheme = useRoomStore((s) => s.setLightTheme);
  const cancelPlacement = useRoomStore((s) => s.cancelPlacement);
  const rotateGhost = useRoomStore((s) => s.rotateGhost);
  const selectItem = useRoomStore((s) => s.selectItem);

  const selected = selectedId ? items.find((i) => i.id === selectedId) ?? null : null;
  const selectedDef = selected ? CATALOG_BY_ID[selected.type] : null;

  const rootItems: MenuItem[] = useMemo(() => ([
    { id: 'tienda', label: 'Tienda', icon: ShoppingBag, kind: 'root' },
    { id: 'editar', label: 'Editar', icon: Pencil, kind: 'root' },
    { id: 'biblioteca', label: 'Biblioteca', icon: BookOpen, kind: 'root' },
    { id: 'calendario', label: 'Calendario', icon: CalendarDays, kind: 'root' },
    { id: 'cuenta', label: 'Cuenta', icon: UserRound, kind: 'root' },
  ]), []);

  const currentItems: MenuItem[] = useMemo(() => {
    if (focusMode === 'calendario') {
      return [
        { id: 'cal-prev', label: 'Mes anterior', icon: ChevronLeft, kind: 'action' },
        { id: 'cal-next', label: 'Mes siguiente', icon: ChevronRight, kind: 'action' },
        { id: 'cal-today', label: 'Hoy', icon: CalendarDays, kind: 'action' },
        { id: 'cal-add', label: 'Agregar evento', icon: Plus, kind: 'action' },
        { id: 'cal-plan', label: 'Organizar día', icon: Pencil, kind: 'action' },
      ];
    }
    if (focusMode === 'biblioteca' || focusMode === 'libro') {
      if (focusMode === 'libro') {
        return [
          { id: 'book-faces', label: 'Caras 3D', icon: Package, kind: 'action' },
          { id: 'book-notes', label: 'Notas', icon: Pencil, kind: 'action' },
          { id: 'book-frags', label: 'Fragmentos', icon: BookOpen, kind: 'action' },
          { id: 'book-settings', label: 'Ajustes', icon: Paintbrush, kind: 'action' },
          { id: 'book-mode', label: 'Lomo / Frente', icon: RotateCw, kind: 'action' },
        ];
      }
      return [
        { id: 'lib-add', label: 'Agregar libro', icon: Plus, kind: 'action' },
        { id: 'lib-scan', label: 'Escanear lomo', icon: BookOpen, kind: 'action' },
        { id: 'lib-search', label: 'Buscar', icon: Search, kind: 'action' },
        { id: 'lib-filter', label: 'Filtrar', icon: Filter, kind: 'action' },
      ];
    }

    if (level === 'account') {
      return [
        { id: 'account-open', label: 'Mi cuenta', icon: UserRound, kind: 'action' },
        { id: 'hand-toggle', label: menuHand === 'right' ? 'Modo zurdo' : 'Modo diestro', icon: RotateCcw, kind: 'hand' },
      ];
    }
    if (level === 'theme') {
      return (['dia', 'tarde', 'noche'] as LightTheme[]).map((t) => ({ id: t, label: THEME_LABEL[t], icon: SunMoon, kind: 'theme' as const }));
    }
    if (level === 'color' && selectedDef?.colorVariants?.length) {
      return selectedDef.colorVariants.map((v) => ({ id: `color:${v.id}`, label: v.label, icon: Palette, kind: 'color' as const, tint: v.tint }));
    }
    if (level === 'edit') {
      if (selectedDef) {
        if (confirmDelete) {
          return [
            { id: 'delete-confirm', label: 'Confirmar', icon: Trash2, kind: 'action' },
            { id: 'delete-cancel', label: 'Cancelar', icon: X, kind: 'action' },
            { id: 'done', label: 'Listo', icon: Check, kind: 'action' },
          ];
        }
        const actions: MenuItem[] = [
          { id: 'move', label: 'Mover', icon: Move, kind: 'action' },
          { id: 'rotate', label: 'Rotar 90°', icon: RotateCw, kind: 'action' },
        ];
        if (selectedDef.colorVariants && selectedDef.colorVariants.length > 0) {
          actions.push({ id: 'color', label: 'Color', icon: Paintbrush, kind: 'action' });
        }
        if (selected?.type === 'biblioteca') {
          actions.push({ id: 'estilo', label: 'Estilo', icon: Paintbrush, kind: 'action' });
        }
        actions.push(
          { id: 'delete', label: 'Quitar', icon: Trash2, kind: 'action' },
          { id: 'done', label: 'Listo', icon: Check, kind: 'action' },
        );
        return actions;
      }
      if (confirmReset) {
        return [
          { id: 'reset-confirm', label: 'Confirmar', icon: RotateCcw, kind: 'action' },
          { id: 'reset-cancel', label: 'Cancelar', icon: X, kind: 'action' },
        ];
      }
      return [
        { id: 'shop', label: 'Tienda', icon: ShoppingBag, kind: 'action' },
        { id: 'estilo', label: 'Estilo', icon: Paintbrush, kind: 'action' },
        { id: 'reset', label: 'Reiniciar', icon: RotateCcw, kind: 'action' },
        { id: 'luz', label: 'Luz', icon: SunMoon, kind: 'action' },
        { id: 'superficies', label: 'Pared y piso', icon: Paintbrush, kind: 'action' },
      ];
    }
    if (level === 'category' && activeCategory) {
      return CATALOG.filter((c) => c.categoria === activeCategory).map((c) => ({
        id: c.id,
        label: c.nombre,
        icon: Package,
        kind: 'catalog' as const,
        thumb: c.thumbPath,
      }));
    }
    return rootItems;
  }, [focusMode, level, activeCategory, selectedDef, selected, confirmDelete, confirmReset, rootItems, menuHand]);

  const visible = useMemo(() => {
    const list = currentItems;
    if (list.length === 0) return [] as { item: MenuItem; angle: number }[];
    const count = list.length;
    const step = 360 / count;
    return list.map((item, index) => ({ item, angle: -90 + index * step + rotation }));
  }, [currentItems, rotation]);

  useEffect(() => { setRotation(0); setMobileIndex(0); }, [level, focusMode, activeCategory, selectedId]);
  useEffect(() => { if (!selectedId) setConfirmDelete(false); }, [selectedId]);

  const forceOpen = focusMode !== 'none';
  const isOpen = open || forceOpen;
  const showDial = isOpen && !ghost;

  const title =
    focusMode === 'calendario' ? 'Calendario' :
    focusMode === 'biblioteca' ? 'Biblioteca' :
    focusMode === 'libro' ? 'Libro' :
    level === 'edit' ? (selectedDef ? selectedDef.nombre : 'Editar habitación') :
    level === 'category' ? (activeCategory ? CAT_LABEL[activeCategory] : 'Categoría') :
    level === 'theme' ? 'Luz' :
    level === 'account' ? 'Cuenta' :
    level === 'color' ? 'Color' :
    'Menú';

  function closeAll() { setOpen(false); setLevel('root'); setActiveCategory(null); setRotation(0); setConfirmDelete(false); setConfirmReset(false); }
  function closeToEdit() { setOpen(false); setLevel('edit'); setActiveCategory(null); setRotation(0); setConfirmDelete(false); setConfirmReset(false); }
  function goBack() {
    if (focusMode !== 'none') { setFocusMode('none'); return; }
    if (level === 'color' || level === 'theme' || level === 'category') { setLevel('edit'); setActiveCategory(null); return; }
    if (level === 'edit' || level === 'account') { setLevel('root'); setActiveCategory(null); return; }
    closeAll();
  }

  function onRootAction(id: RootId) {
    if (id === 'tienda') { onOpenShop(); closeAll(); return; }
    if (id === 'cuenta') { setLevel('account'); return; }
    if (id === 'biblioteca') { onOpenLibrary(); closeAll(); return; }
    if (id === 'calendario') { onOpenCalendar(); closeAll(); return; }
    if (id === 'editar') { setMode('editar'); setLevel('edit'); return; }
  }

  function onPick(item: MenuItem) {
    if (suppressClickRef.current) { suppressClickRef.current = false; return; }
    if (item.kind === 'root') return onRootAction(item.id as RootId);
    if (item.kind === 'theme') { setLightTheme(item.id as LightTheme); return; }
    if (item.kind === 'hand') { setMenuHand(menuHand === 'right' ? 'left' : 'right'); return; }
    if (item.kind === 'subcategory') {
      const cat = item.id.replace('cat-', '') as CatalogItem['categoria'];
      setActiveCategory(cat);
      setLevel('category');
      return;
    }
    if (item.kind === 'color') {
      const variant = item.id.replace('color:', '');
      setSelectedColor(variant);
      return;
    }
    if (item.kind === 'catalog') {
      setMode('editar');
      pickCatalogItem(item.id as CatalogItem['id']);
      closeAll();
      return;
    }
    if (item.kind === 'action') {
      if (item.id === 'shop') { onOpenShop(); closeToEdit(); return; }
      if (item.id === 'superficies') { onOpenSurfaces(); closeToEdit(); return; }
      if (item.id === 'luz') { setLevel('theme'); return; }
      if (item.id === 'account-open') { onOpenAccount(); closeAll(); return; }
      if (item.id === 'move') { startMoveSelected(); closeAll(); return; }
      if (item.id === 'rotate') { rotateSelected(); return; }
      if (item.id === 'color') { setLevel('color'); return; }
      if (item.id === 'estilo') { onOpenStyles(); closeAll(); return; }
      if (item.id === 'delete') { setConfirmDelete(true); return; }
      if (item.id === 'delete-cancel') { setConfirmDelete(false); return; }
      if (item.id === 'delete-confirm') { setConfirmDelete(false); removeSelected(); return; }
      if (item.id === 'done') { selectItem(null); setConfirmDelete(false); setLevel('edit'); return; }
      if (item.id === 'reset') { setConfirmReset(true); return; }
      if (item.id === 'reset-cancel') { setConfirmReset(false); return; }
      if (item.id === 'reset-confirm') { setConfirmReset(false); resetRoom(); closeAll(); return; }
      if (item.id === 'cal-prev' || item.id === 'cal-next' || item.id === 'cal-today' || item.id === 'cal-add' || item.id === 'cal-plan') {
        window.dispatchEvent(new CustomEvent('calendar-action', { detail: item.id }));
        if (item.id === 'cal-add' || item.id === 'cal-plan') closeAll();
        return;
      }
      if (item.id.startsWith('lib-') || item.id.startsWith('book-')) {
        window.dispatchEvent(new CustomEvent('library-action', { detail: item.id }));
        if (item.id === 'lib-add' || item.id === 'lib-scan') closeAll();
        return;
      }
    }
  }

  // En PC, vista normal: centrado abajo; al enfocar calendario/biblioteca/libro: esquina inferior derecha.
  const desktopRight = focusMode !== 'none';
  const compact = !isMobile && (open || focusMode !== 'none');
  const ringRadius = compact ? 72 : 92;
  const center = compact ? 112 : 140;
  const size = center * 2;
  const itemSize = compact ? 54 : 64;
  const count = Math.max(1, visible.length);
  const step = 360 / count;

  useEffect(() => {
    const el = ringRef.current;
    if (!el || !showDial) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      setRotation((r) => r + dir * (360 / Math.max(1, count)));
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { (navigator as any).vibrate?.(8); } catch { /* noop */ }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [count, showDial]);

  const onRingPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
    dragRef.current = { pointerId: e.pointerId, startAngle: angle, startRotation: rotation, moved: false };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };
  const onRingPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
    const delta = shortestDelta(d.startAngle, angle);
    if (Math.abs(delta) > 6) d.moved = true;
    if (d.moved) {
      setDragging(true);
      setRotation(d.startRotation + delta);
    }
  };
  const onRingPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (d.moved) {
      suppressClickRef.current = true;
      setRotation((r) => {
        const snapped = Math.round(r / step) * step;
        return snapped;
      });
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { (navigator as any).vibrate?.(8); } catch { /* noop */ }
      }
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const centerLabel = (focusMode !== 'none' || level !== 'root') ? 'Volver' : 'Cerrar';
  const CenterIcon = (focusMode !== 'none' || level !== 'root') ? ChevronLeft : X;

  const mobileItems = currentItems;
  const mobileActive = Math.min(mobileIndex, Math.max(0, mobileItems.length - 1));

  // Mientras la Tienda esté abierta no dejamos ni sombras ni flechas del dial en el DOM.
  if (hidden) return null;

  return (
    <div className="opacity-100 transition-opacity duration-200">
      {isMobile ? (
        !ghost && (
          <Mp3ClickWheel
            items={mobileItems}
            title={title}
            side={menuHand}
            open={open}
            forceOpen={forceOpen}
            canGoBack={focusMode !== 'none' || level !== 'root'}
            onOpen={() => setOpen(true)}
            onClose={closeAll}
            onBack={goBack}
            onSelect={(item) => onPick(item as MenuItem)}
            activeIndex={mobileActive}
            onActiveIndexChange={setMobileIndex}
          />
        )
      ) : (
      <div
        className={`pointer-events-none absolute bottom-6 z-40 flex flex-col ${desktopRight ? 'right-6 items-end' : 'left-1/2 -translate-x-1/2 items-center'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)', paddingRight: desktopRight ? 'env(safe-area-inset-right)' : undefined }}
      >
        {showDial && (
          <div className={`pointer-events-auto mb-3 flex flex-col gap-2 ${desktopRight ? 'items-end' : 'items-center'}`}>
            {title !== 'Menú' && (
              <div
                className="max-w-[240px] rounded-full px-4 py-2 shadow-lg backdrop-blur-xl"
                style={{
                  background: 'linear-gradient(135deg, rgba(255,252,248,0.62), rgba(255,241,232,0.34))',
                  border: '1px solid rgba(255,255,255,0.55)',
                  boxShadow: '0 10px 28px rgba(90,60,40,0.14), inset 0 1px 0 rgba(255,255,255,0.8)',
                }}
              >
                <p className="truncate text-center text-sm font-semibold" style={{ color: '#3B2F2A' }}>{title}</p>
              </div>
            )}

            <div
              className="relative shadow-2xl backdrop-blur-xl"
              style={{
                width: size,
                height: size,
                borderRadius: 42,
                background: 'linear-gradient(145deg, rgba(255,251,246,0.58), rgba(244,228,214,0.30))',
                border: '1px solid rgba(255,255,255,0.6)',
                boxShadow: '0 22px 50px rgba(74, 52, 38, 0.18), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -10px 24px rgba(201, 154, 125, 0.10)',
                touchAction: 'none',
              }}
              onPointerDown={onRingPointerDown}
              onPointerMove={onRingPointerMove}
              onPointerUp={onRingPointerUp}
              onPointerCancel={onRingPointerUp}
            >
              <div className="absolute rounded-[32px] border" style={{ inset: 24, borderColor: 'rgba(255,255,255,0.45)', background: 'rgba(255,255,255,0.08)' }} />
              <div className="absolute rounded-full border" style={{ inset: 62, borderColor: 'rgba(255,255,255,0.35)' }} />

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { if (focusMode !== 'none') { setFocusMode('none'); return; } if (level === 'root') { closeAll(); } else { goBack(); } }}
                className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full shadow-inner backdrop-blur-md"
                style={{
                  width: 78,
                  height: 78,
                  color: '#3B2F2A',
                  background: 'linear-gradient(180deg, rgba(255,250,244,0.82), rgba(247,233,220,0.55))',
                  border: '1px solid rgba(255,255,255,0.7)',
                  boxShadow: '0 8px 18px rgba(90,60,40,0.12), inset 0 1px 0 rgba(255,255,255,0.9)',
                }}
                aria-label={centerLabel}
                title={centerLabel}
              >
                <CenterIcon size={22} />
                <span className="mt-1 text-[10px] font-semibold">{centerLabel}</span>
              </button>

              {visible.map(({ item, angle }) => {
                const x = Math.cos((angle * Math.PI) / 180) * ringRadius;
                const y = Math.sin((angle * Math.PI) / 180) * ringRadius;
                const Icon = item.icon;
                const isColor = item.kind === 'color';
                return (
                  <button
                    key={`${focusMode}-${level}-${activeCategory ?? 'none'}-${item.id}`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onPick(item)}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl shadow-md transition-all duration-150 hover:-translate-y-[calc(50%+2px)] hover:scale-[1.04] active:scale-[0.98]"
                    style={{
                      left: center + x,
                      top: center + y,
                      width: itemSize,
                      height: itemSize,
                      color: '#3B2F2A',
                      background: 'linear-gradient(180deg, rgba(255,252,248,0.78), rgba(246,232,220,0.48))',
                      border: '1px solid rgba(255,255,255,0.68)',
                      boxShadow: '0 8px 18px rgba(90,60,40,0.10), inset 0 1px 0 rgba(255,255,255,0.9)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                    }}
                    aria-label={item.label}
                    title={item.label}
                  >
                    <div style={{ transform: `rotate(${-rotation}deg)` }} className="flex flex-col items-center justify-center">
                      {item.thumb ? (
                        <img src={item.thumb} alt="" className="h-8 w-8 object-contain" draggable={false} />
                      ) : isColor ? (
                        <span className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: item.tint ?? '#E7D8C8', borderColor: 'rgba(255,255,255,0.85)', boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.6)' }} />
                      ) : (
                        <Icon size={20} />
                      )}
                      <span className="mt-0.5 max-w-[60px] text-[9px] font-medium leading-[1.05] text-center whitespace-normal break-words" style={{ color: '#3B2F2A' }}>
                        {item.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {dragging && <p className="text-[10px]" style={{ color: '#7A6257' }}>Soltá para ajustar</p>}
          </div>
        )}

        {!forceOpen && !ghost && !showDial && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="pointer-events-auto mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-full shadow-xl transition-transform hover:scale-[1.03] active:scale-[0.98]"
            style={{
              background: 'linear-gradient(145deg, rgba(255,251,246,0.62), rgba(244,228,214,0.36))',
              border: '1px solid rgba(255,255,255,0.7)',
              color: '#C96D52',
              boxShadow: '0 14px 30px rgba(74, 52, 38, 0.18), inset 0 1px 0 rgba(255,255,255,0.9)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
            aria-label="Abrir menú"
            title="Abrir menú"
          >
            <span className="text-xl">☰</span>
          </button>
        )}

        {mode === 'editar' && !open && !forceOpen && !ghost && (
          <div
            className="pointer-events-auto mt-2 rounded-2xl px-3 py-2 shadow-lg backdrop-blur-xl"
            style={{
              border: '1px solid rgba(255,255,255,0.6)',
              color: '#3B2F2A',
              background: 'linear-gradient(145deg, rgba(255,251,246,0.72), rgba(244,228,214,0.42))',
              boxShadow: '0 10px 24px rgba(74, 52, 38, 0.12), inset 0 1px 0 rgba(255,255,255,0.85)',
            }}
          >
            <p className="text-[11px] font-medium" style={{ color: '#C96D52' }}>Edición activa</p>
            <button type="button" onClick={() => { cancelPlacement(); setMode('habitacion'); }} className="mt-1 min-h-[36px] rounded-lg px-2 text-[11px] underline" style={{ color: '#6F5A50' }}>
              Salir de edición
            </button>
          </div>
        )}
      </div>
      )}

{ghost && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 w-[min(560px,calc(100vw-24px))] -translate-x-1/2" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="pointer-events-auto rounded-2xl border bg-white/95 px-3 py-3 shadow-xl backdrop-blur" style={{ borderColor: '#E6D8C8' }}>
            <p className="mb-2 text-center text-xs font-medium" style={{ color: '#6F5A50' }}>
              Tocá el piso para colocar · en superficie se apoya sobre un mueble
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={() => useRoomStore.getState().confirmPlacement()} className="min-h-[42px] rounded-xl px-4 text-sm font-semibold" style={{ backgroundColor: ghost.valid ? '#C96D52' : '#D8CDC2', color: ghost.valid ? '#FFF8F3' : '#7A6A62' }}>
                Colocar
              </button>
              <button type="button" onClick={() => rotateGhost()} className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 text-sm font-semibold" style={{ borderColor: '#D9CBB8', color: '#3B2F2A', backgroundColor: '#FFF9F3' }}>
                <RotateCw size={16} /> Rotar (R)
              </button>
              {(() => {
                const def = CATALOG_BY_ID[ghost.type];
                if (!def?.colorVariants?.length) return null;
                return (
                  <div className="flex items-center gap-1.5 rounded-xl border px-2 py-1.5" style={{ borderColor: '#D9CBB8', backgroundColor: '#FFF9F3' }}>
                    <span className="px-1 text-xs font-medium" style={{ color: '#6F5A50' }}>Color</span>
                    {def.colorVariants.map((v) => (
                      <button key={v.id} type="button" onClick={() => useRoomStore.setState((s) => s.ghost ? ({ ghost: { ...s.ghost, colorVariant: v.id } }) : s)} className="h-8 w-8 rounded-full border-2" style={{ backgroundColor: v.tint ?? '#E7D8C8', borderColor: (ghost.colorVariant ?? def.defaultColor) === v.id ? '#C96D52' : '#D9CBB8' }} aria-label={`Color ${v.label}`} title={v.label} />
                    ))}
                  </div>
                );
              })()}
              <button type="button" onClick={() => { cancelPlacement(); }} className="min-h-[42px] rounded-xl border px-4 text-sm font-semibold" style={{ borderColor: '#D9CBB8', color: '#6F5A50', backgroundColor: '#FFFFFF' }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
