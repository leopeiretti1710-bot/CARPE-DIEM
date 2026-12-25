import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, X } from 'lucide-react';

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

  const onRingPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    dragRef.current = { pointerId: e.pointerId, lastAngle: angle, accum: 0, moved: false, startX: e.clientX, startY: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (!open && !forceOpen) onOpen();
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
    if (movePx > 8) d.moved = true;
    const threshold = (38 * Math.PI) / 180; // ~38deg per item
    while (d.accum >= threshold) { d.accum -= threshold; step(1); d.moved = true; }
    while (d.accum <= -threshold) { d.accum += threshold; step(-1); d.moved = true; }
    if (d.moved) setDragging(true);
  };

  const onRingPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    // tap on ring (not dragged): left side = prev, right side = next
    if (!d.moved) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const dx = e.clientX - cx;
      if (Math.abs(dx) < 10) step(1);
      else step(dx > 0 ? 1 : -1);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const isOpen = open || forceOpen;
  const sidePos = side === 'left'
    ? { left: 'calc(12px + env(safe-area-inset-left))', right: 'auto' as const }
    : { right: 'calc(12px + env(safe-area-inset-right))', left: 'auto' as const };

  const wheelSize = 148;
  const centerSize = 64;
  const ringOuter = wheelSize;
  const ringInner = centerSize + 18;

  // indicator dot position on ring
  const angleForIndex = ((safeIndex / count) * Math.PI * 2) - Math.PI / 2;
  const dotR = (ringOuter / 2 + ringInner / 2) / 2;
  const dotX = wheelSize / 2 + Math.cos(angleForIndex) * dotR;
  const dotY = wheelSize / 2 + Math.sin(angleForIndex) * dotR;

  // collapsed: compact dial showing first/active icon
  if (!isOpen) {
    const FirstIcon = items[0]?.icon ?? ActiveIcon;
    const first = items[0];
    return (
      <div className="pointer-events-none absolute z-40" style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))', ...sidePos }}>
        <button
          type="button"
          onPointerDown={onRingPointerDown}
          onPointerMove={onRingPointerMove}
          onPointerUp={onRingPointerUp}
          onPointerCancel={onRingPointerUp}
          onClick={() => { if (!dragRef.current) onOpen(); }}
          className="pointer-events-auto relative flex items-center justify-center rounded-full shadow-xl"
          style={{ width: 60, height: 60, backgroundColor: '#FAF4EC', border: '2px solid #D9CBB8', touchAction: 'none', boxShadow: '0 6px 16px rgba(90,60,40,0.22), inset 0 1px 0 rgba(255,255,255,0.9)' }}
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
    );
  }

  return (
    <div className="pointer-events-none absolute z-40" style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))', ...sidePos }}>
      <div className="pointer-events-auto flex flex-col gap-2" style={{ alignItems: side === 'left' ? 'flex-start' : 'flex-end' }}>
        {/* En foco mostramos solo la rueda; el badge compacto aparece en el menú normal. */}
        {!forceOpen && (
          <div className="flex items-center gap-2 rounded-full border px-3 py-2 shadow-lg backdrop-blur" style={{ maxWidth: 'min(220px, calc(100vw - 24px))', backgroundColor: 'rgba(250,244,236,0.97)', borderColor: '#E6D8C8' }}>
            <button
              type="button"
              onClick={() => { if (canGoBack) onBack(); else onClose(); }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: '#EFE5D8', color: '#5A433A' }}
              aria-label={canGoBack ? 'Volver' : 'Cerrar'}
              title={canGoBack ? 'Volver' : 'Cerrar'}
            >
              {canGoBack ? <ChevronLeft size={16} /> : <X size={16} />}
            </button>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold leading-tight" style={{ color: '#3B2F2A' }}>
                {active?.label ?? title}
              </p>
              <p className="text-[9px] leading-tight" style={{ color: '#8A7568' }}>
                {title} · {count > 0 ? (safeIndex + 1) + '/' + count : '0/0'}
              </p>
            </div>
          </div>
        )}

        {/* wheel */}
        <div
          ref={ringRef}
          className="relative select-none rounded-full"
          style={{
            width: wheelSize,
            height: wheelSize,
            touchAction: 'none',
            background: 'radial-gradient(circle at 35% 30%, #FAF4EC 0%, #EFE4D5 58%, #E5D7C6 100%)',
            boxShadow: '0 10px 24px rgba(74,52,38,0.24), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -2px 6px rgba(160,130,100,0.18)',
            border: '1px solid #D9CBB8',
          }}
          onPointerDown={onRingPointerDown}
          onPointerMove={onRingPointerMove}
          onPointerUp={onRingPointerUp}
          onPointerCancel={onRingPointerUp}
        >
          <div className="absolute rounded-full" style={{ inset: 6, border: '1px solid #DCCEBB', boxShadow: 'inset 0 2px 8px rgba(120,90,70,0.10), inset 0 -1px 0 rgba(255,255,255,0.7)' }} />
          <div className="absolute rounded-full" style={{ inset: 18, border: '1px solid #E6DACA', background: 'radial-gradient(circle at 40% 35%, #F6EFE5, #ECE1D2)' }} />

          {Array.from({ length: 24 }).map((_, i) => {
            const major = i % 6 === 0;
            return (
              <span
                key={i}
                className="absolute left-1/2 top-1/2"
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

          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold" style={{ color: '#B8A795' }}>‹</span>
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold" style={{ color: '#B8A795' }}>›</span>
          <span className="absolute left-1/2 top-2 -translate-x-1/2 text-[9px] font-bold" style={{ color: '#C4B3A2' }}>•</span>
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] font-bold" style={{ color: '#C4B3A2' }}>•</span>

          <span
            className="absolute rounded-full"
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
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); if (active) onSelect(active); }}
            className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{
              width: centerSize,
              height: centerSize,
              backgroundColor: '#FAF6F1',
              border: '1px solid #DCCEBE',
              color: '#3B2F2A',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 2px 6px rgba(90,60,40,0.10)',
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

        <p className="pr-1 text-[10px]" style={{ color: '#8A7568', opacity: 0.9 }}>
          {dragging ? 'Soltá para ajustar' : 'Girá o tocá el aro'}
        </p>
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
