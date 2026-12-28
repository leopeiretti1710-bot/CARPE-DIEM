import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';

export type WheelMenuItem = {
  id: string;
  label: string;
  icon: any;
  thumb?: string;
  tint?: string | null;
  kind?: string;
};

type Props = {
  items: WheelMenuItem[];
  title: string;
  side: 'left' | 'right';
  open: boolean;
  forceOpen: boolean; // focusMode
  canGoBack: boolean;  // focusMode or level != root
  onOpen: () => void;
  onClose: () => void;
  onBack: () => void;
  onSelect: (item: WheelMenuItem) => void;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
};

const HINTS: Record<string, string> = {
  tienda: 'Muebles y más',
  shop: 'Muebles y más',
  editar: 'Luz y paredes',
  biblioteca: 'Tus libros',
  'lib-add': 'Sumar libros',
  'lib-scan': 'Escanear lomo',
  'lib-search': 'Buscar libros',
  'lib-filter': 'Filtrar',
  'book-faces': 'Tapas y lomos',
  'book-notes': 'Tus notas',
  'book-frags': 'Fragmentos',
  'book-settings': 'Ajustes',
  'book-mode': 'Lomo / Frente',
  calendario: 'Tu mes',
  'cal-prev': 'Mes anterior',
  'cal-next': 'Mes siguiente',
  'cal-today': 'Volver a hoy',
  'cal-add': 'Nuevo evento',
  'cal-plan': 'Organizar día',
  cuenta: 'Sesión y ayuda',
  'account-open': 'Sesión y ayuda',
  'hand-toggle': 'Zurdo / Diestro',
  reset: 'Estado inicial',
  luz: 'Día · Tarde · Noche',
  dia: 'Luz de día',
  tarde: 'Luz de tarde',
  noche: 'Luz de noche',
  superficies: 'Pisos y paredes',
  move: 'Ubicación',
  rotate: 'Giro 90°',
  color: 'Elegir tono',
  delete: 'Quitar mueble',
  done: 'Terminar',
};

function hintFor(item: WheelMenuItem | undefined, title: string): string {
  if (!item) return '';
  if (HINTS[item.id]) return HINTS[item.id];
  if (item.kind === 'color') return 'Elegir tono';
  if (item.kind === 'catalog') return 'Colocar mueble';
  if (title === 'Menú') return '';
  return title;
}

function normalizeIndex(i: number, len: number) {
  if (len <= 0) return 0;
  return ((i % len) + len) % len;
}

export function Mp3ClickWheel({
  items,
  title,
  side,
  open,
  forceOpen,
  canGoBack,
  onOpen,
  onClose,
  onBack,
  onSelect,
  activeIndex,
  onActiveIndexChange,
}: Props) {
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    lastAngle: number;
    accum: number;
    moved: boolean;
    startX: number;
    startY: number;
  } | null>(null);
  const tapGuardRef = useRef(0);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const [pulse, setPulse] = useState(0);

  const count = Math.max(1, items.length);
  const safeIndex = normalizeIndex(activeIndex, count);
  const active = items[safeIndex];
  const ActiveIcon = active?.icon;

  useEffect(() => { setPulse((p) => p + 1); }, [active?.id]);

  // keep active index always valid (safe positive modulo) when items change
  useEffect(() => {
    if (items.length === 0) return;
    const safe = ((activeIndex % items.length) + items.length) % items.length;
    if (safe !== activeIndex) onActiveIndexChange(safe);
  }, [items.length, activeIndex, onActiveIndexChange]);

  const step = (dir: 1 | -1) => {
    if (count === 0) return;
    onActiveIndexChange((((safeIndex + dir) % count) + count) % count);
    try { (navigator as any)?.vibrate?.(6); } catch { /* noop */ }
  };

  // Ejecuta la acción en pointerUp y bloquea el onClick posterior (móvil puede demorarlo) para no disparar dos veces.
  const fireTap = (action: () => void) => {
    const now = performance.now();
    if (now - tapGuardRef.current < 400) return;
    tapGuardRef.current = now;
    action();
  };

  const tapProps = (action: () => void) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => e.stopPropagation(),
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      fireTap(action);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => e.stopPropagation(),
    onClick: (e: ReactMouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      fireTap(action);
    },
  });

  const onRingPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    dragRef.current = { pointerId: e.pointerId, lastAngle: angle, accum: 0, moved: false, startX: e.clientX, startY: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onRingPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    let delta = angle - d.lastAngle;
    // wrap -pi/pi
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    d.lastAngle = angle;
    d.accum += delta;
    const movePx = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    if (movePx >= 10) d.moved = true;
    const threshold = (38 * Math.PI) / 180; // ~38deg per item
    while (d.accum >= threshold) { d.accum -= threshold; step(1); d.moved = true; }
    while (d.accum <= -threshold) { d.accum += threshold; step(-1); d.moved = true; }
    if (d.moved) setDragging(true);
  };

  const onRingPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const movePx = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    // tap limpio (< 10px y giro mínimo): izquierda = anterior, derecha = siguiente
    if (!d.moved && movePx < 10 && Math.abs(d.accum) < 0.35) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const dx = e.clientX - cx;
      if (Math.abs(dx) < 10) step(1);
      else step(dx > 0 ? 1 : -1);
    }
    if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const onRingPointerCancel = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== e.pointerId) return;
    if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const isOpen = open || forceOpen;
  const sidePos = side === 'left'
    ? { left: 'calc(12px + env(safe-area-inset-left))', right: 'auto' as const, transform: 'none' }
    : { right: 'calc(12px + env(safe-area-inset-right))', left: 'auto' as const, transform: 'none' };

  const wheelSize = 148;
  const centerSize = 64;
  const ringInner = centerSize + 18;

  // indicator dot position on ring
  const angleForIndex = ((safeIndex / count) * Math.PI * 2) - Math.PI / 2;
  const dotR = (wheelSize / 2 + ringInner / 2) / 2;
  const dotX = wheelSize / 2 + Math.cos(angleForIndex) * dotR;
  const dotY = wheelSize / 2 + Math.sin(angleForIndex) * dotR;

  // collapsed: compact dial + píldora cálida con el nombre de la acción
  if (!isOpen) {
    const FirstIcon = items[0]?.icon ?? ActiveIcon;
    const first = items[0];
    return (
      <div className="pointer-events-none absolute z-40" style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))', ...sidePos }}>
        <div className="relative flex flex-col items-center">
          <span
            className="pointer-events-none mb-2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-xl"
            style={{
              background: 'linear-gradient(135deg, rgba(255,252,248,0.66), rgba(255,241,232,0.34))',
              border: '1px solid rgba(255,255,255,0.6)',
              color: '#3B2F2A',
              boxShadow: '0 8px 18px rgba(90,60,40,0.12), inset 0 1px 0 rgba(255,255,255,0.85)',
            }}
          >
            {title === 'Menú' ? 'Menú' : title}
          </span>
          <button
            type="button"
            {...tapProps(onOpen)}
            className="pointer-events-auto relative flex items-center justify-center rounded-full"
            style={{ width: 60, height: 60, backgroundColor: '#FAF4EC', border: '2px solid #D9CBB8', touchAction: 'manipulation', boxShadow: '0 6px 16px rgba(90,60,40,0.22), inset 0 1px 0 rgba(255,255,255,0.9)' }}
            aria-label="Abrir menú"
            title="Abrir menú"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="absolute left-1/2 top-1/2" style={{ width: 2, height: 5, backgroundColor: '#D9CBB8', borderRadius: 2, transform: 'translate(-50%, -50%) rotate(' + (i * 30) + 'deg) translateY(-24px)' }} />
            ))}
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: '#F3EADF', color: '#3B2F2A' }}>
              {first?.thumb ? <img src={first.thumb} alt="" className="h-6 w-6 object-contain" draggable={false} /> : (FirstIcon ? <FirstIcon size={20} /> : <span className="text-sm">•</span>)}
            </span>
          </button>
        </div>
      </div>
    );
  }

  const hint = hintFor(active, title);
  const showBack = canGoBack || forceOpen;

  return (
    <div className="pointer-events-none absolute z-40" style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))', ...sidePos }}>
      <div className="pointer-events-auto flex flex-col items-center gap-2">
        {/* Display recto: siempre visible cuando el aro está abierto, incluido focusMode */}
        <div
          className="flex items-center gap-2 rounded-2xl px-2.5 py-2 shadow-lg"
          style={{ maxWidth: 'min(250px, calc(100vw - 24px))', backgroundColor: 'rgba(250,244,236,0.97)', border: '1px solid #D9CBB8', boxShadow: '0 2px 0 #CBBBA6' }}
        >
          <button
            type="button"
            {...tapProps(() => { if (showBack) onBack(); else onClose(); })}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: '#EFE5D8', color: '#5A433A', touchAction: 'manipulation' }}
            aria-label={showBack ? 'Volver' : 'Cerrar'}
            title={showBack ? 'Volver' : 'Cerrar'}
          >
            {showBack ? <span className="text-lg font-bold leading-none">←</span> : <X size={18} />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight" style={{ color: '#3B2F2A' }}>
              {active?.label ?? title}
            </p>
            <p className="truncate text-[10px] leading-tight" style={{ color: '#8A7568' }}>
              {hint ? hint + ' · ' : ''}{count > 0 ? (safeIndex + 1) + '/' + count : '0/0'}
            </p>
            <p className="truncate text-[9px] leading-tight" style={{ color: '#A0897B' }}>
              Tocá el centro para abrir
            </p>
          </div>
        </div>

        {/* wheel: touch-action: none solo donde se arrastra */}
        <div
          ref={ringRef}
          className="relative z-10 select-none rounded-full backdrop-blur-xl"
          style={{
            width: wheelSize,
            height: wheelSize,
            touchAction: 'none',
            background: 'linear-gradient(145deg, rgba(255,251,246,0.60), rgba(244,228,214,0.32))',
            boxShadow: '0 16px 34px rgba(74,52,38,0.20), inset 0 1px 0 rgba(255,255,255,0.92), inset 0 -8px 18px rgba(201,154,125,0.10)',
            border: '1px solid rgba(255,255,255,0.68)',
          }}
          onPointerDown={onRingPointerDown}
          onPointerMove={onRingPointerMove}
          onPointerUp={onRingPointerUp}
          onPointerCancel={onRingPointerCancel}
        >
          <div className="pointer-events-none absolute rounded-full" style={{ inset: 6, border: '1px solid #DCCEBB', boxShadow: 'inset 0 2px 8px rgba(120,90,70,0.10), inset 0 -1px 0 rgba(255,255,255,0.7)' }} />
          <div className="pointer-events-none absolute rounded-full" style={{ inset: 18, border: '1px solid #E6DACA', background: 'radial-gradient(circle at 40% 35%, #F6EFE5, #ECE1D2)' }} />

          {Array.from({ length: 24 }).map((_, i) => {
            const major = i % 6 === 0;
            return (
              <span
                key={i}
                className="pointer-events-none absolute left-1/2 top-1/2"
                style={{
                  width: major ? 2 : 1,
                  height: major ? 8 : 5,
                  backgroundColor: major ? '#CDBBA6' : '#DACAB7',
                  borderRadius: 2,
                  opacity: major ? 0.95 : 0.65,
                  transform: 'translate(-50%, -50%) rotate(' + (i * 15) + 'deg) translateY(-' + (wheelSize / 2 - 10) + 'px)',
                }}
              />
            );
          })}

          <button
            type="button"
            {...tapProps(() => step(-1))}
            className="absolute z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-base font-bold"
            style={{ left: 0, top: '50%', color: '#8A6A5A', touchAction: 'manipulation' }}
            aria-label="Anterior"
            title="Anterior"
          >‹</button>
          <button
            type="button"
            {...tapProps(() => step(1))}
            className="absolute z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-base font-bold"
            style={{ right: 0, top: '50%', color: '#8A6A5A', touchAction: 'manipulation' }}
            aria-label="Siguiente"
            title="Siguiente"
          >›</button>
          <span className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 text-[9px] font-bold" style={{ color: '#C4B3A2' }}>•</span>
          <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] font-bold" style={{ color: '#C4B3A2' }}>•</span>

          <span
            className="pointer-events-none absolute rounded-full"
            style={{
              width: 10,
              height: 10,
              left: dotX - 5,
              top: dotY - 5,
              backgroundColor: '#C96D52',
              boxShadow: '0 0 0 3px rgba(201,109,82,0.18)',
              transition: dragging ? 'none' : 'left 140ms ease, top 140ms ease',
            }}
          />

          <button
            type="button"
            {...tapProps(() => { if (active) onSelect(active); })}
            className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{
              width: centerSize,
              height: centerSize,
              background: 'linear-gradient(180deg, rgba(255,250,244,0.82), rgba(247,233,220,0.52))',
              border: '1px solid rgba(255,255,255,0.72)',
              color: '#3B2F2A',
              touchAction: 'manipulation',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 4px 10px rgba(90,60,40,0.12)',
              backdropFilter: 'blur(8px)',
            }}
            aria-label={active ? 'Seleccionar ' + active.label : 'Seleccionar'}
            title={active ? 'Seleccionar ' + active.label : 'Seleccionar'}
          >
            <span key={(active?.id ?? 'none') + '-' + pulse} className="flex items-center justify-center" style={{ animation: 'mp3icon 160ms ease-out' }}>
              {active?.thumb ? (
                <img src={active.thumb} alt="" className="h-8 w-8 object-contain" draggable={false} />
              ) : active?.tint ? (
                <span className="h-8 w-8 rounded-full border-2" style={{ backgroundColor: active.tint, borderColor: '#D9CBB8' }} />
              ) : ActiveIcon ? (
                <ActiveIcon size={26} />
              ) : (
                <span className="text-xs font-semibold">OK</span>
              )}
            </span>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes mp3icon {
          from { transform: scale(0.86) translateY(3px); opacity: 0.55; }
          to { transform: scale(1) translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
