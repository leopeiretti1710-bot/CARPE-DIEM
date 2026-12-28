import { useMemo, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { CATALOG, type CatalogItem, type FurnitureCategory } from '../../data/catalog';
import {
  CURTAIN_COLORS,
  FLOOR_STYLES,
  WALL_STYLES,
  WINDOW_FRAMES,
  floorColors,
  wallColors,
  wallTargetPatch,
  type FloorStyleId,
  type WallStyleId,
  type WallTarget,
} from '../../data/roomSurfaces';
import { useRoomStore } from '../../store/useRoomStore';
import { useLibraryStore } from '../../store/useLibraryStore';
import { BOOKSHELF_STYLE_IDS, SHELF_STYLES } from '../../data/bookshelfStyles';

export type ShopTab = 'todo' | 'superficies' | 'estilos-biblioteca' | FurnitureCategory;

const TABS: { id: ShopTab; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'estilos-biblioteca', label: 'Estilos de biblioteca' },
  { id: 'superficies', label: 'Pisos y paredes' },
  { id: 'mobiliario', label: 'Mobiliario' },
  { id: 'escritorio', label: 'Escritorio' },
  { id: 'pared', label: 'Pared' },
  { id: 'decoracion', label: 'Decoración' },
  { id: 'funcionales', label: 'Funcionales' },
];

const WALL_TARGETS: { id: WallTarget; label: string }[] = [
  { id: 'ambas', label: 'Ambas' },
  { id: 'izquierda', label: 'Pared izq.' },
  { id: 'trasera', label: 'Pared trasera' },
];

function locationTag(item: CatalogItem): string {
  if (item.capa === 'surface') return 'Sobre mueble';
  if (item.capa === 'wall') return 'Pared';
  if (item.capa === 'rug') return 'Alfombra';
  return 'Piso';
}

function sizeLabel(item: CatalogItem): string {
  return `${item.ancho}×${item.profundidad}`;
}

/** Miniaturas vectoriales nítidas para los ítems que no tienen WebP propio. */
function ShopThumb({ item }: { item: CatalogItem }) {
  const common = { viewBox: '0 0 96 96', className: 'h-full w-full max-h-full max-w-full', role: 'img' as const, 'aria-label': item.nombre };
  if (item.id === 'biblioteca') {
    return (
      <svg {...common}>
        <rect x="12" y="14" width="72" height="68" rx="6" fill="#C79F80" />
        <rect x="17" y="20" width="62" height="56" rx="3" fill="#E6C6A6" />
        <rect x="20" y="43" width="56" height="5" rx="2" fill="#A97858" />
        <rect x="20" y="68" width="56" height="5" rx="2" fill="#A97858" />
        {[22, 30, 38, 48, 57, 66].map((x, i) => <rect key={x} x={x} y={27 + (i % 2) * 3} width={5 + (i % 3)} height={16 - (i % 2) * 3} rx="1.5" fill={['#C96D52', '#72B4E8', '#6BAE75', '#F2C14E', '#9F86C0', '#D98F6A'][i]} />)}
        {[24, 33, 42, 51, 60, 69].map((x, i) => <rect key={x} x={x} y={52 + (i % 2) * 2} width={5 + (i % 3)} height={16 - (i % 2) * 2} rx="1.5" fill={['#9F86C0', '#D98F6A', '#C96D52', '#72B4E8', '#6BAE75', '#F2C14E'][i]} />)}
      </svg>
    );
  }
  if (item.id === 'calendario') {
    return (
      <svg {...common}>
        <rect x="14" y="12" width="68" height="72" rx="6" fill="#D8C9B8" />
        <rect x="19" y="17" width="58" height="62" rx="4" fill="#FFF9F1" />
        <rect x="19" y="17" width="58" height="14" rx="4" fill="#C96D52" />
        <rect x="29" y="23" width="28" height="3" rx="1.5" fill="#FFF2E7" />
        {Array.from({ length: 30 }).map((_, i) => (
          <rect key={i} x={23 + (i % 7) * 7.4} y={36 + Math.floor(i / 7) * 10} width="5.6" height="6.4" rx="1.4" fill={i === 20 ? '#C96D52' : '#EADDD0'} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <circle key={i} cx={22 + i * 7.4} cy="17" r="1.8" fill="#B6B9C3" />
        ))}
      </svg>
    );
  }
  if (item.id === 'cuadro') {
    return (
      <svg {...common}>
        <rect x="12" y="17" width="72" height="62" rx="4" fill="#A97858" />
        <rect x="17" y="22" width="62" height="52" rx="2" fill="#F6ECDD" />
        <rect x="23" y="28" width="50" height="40" rx="2" fill="#DDE9D6" />
        <path d="M26 62 C40 48 50 54 72 34" fill="none" stroke="#8EAE87" strokeWidth="3" strokeLinecap="round" />
        <path d="M26 68 C45 58 56 62 72 48" fill="none" stroke="#C9A17C" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="62" cy="38" r="5" fill="#F2C14E" opacity="0.85" />
      </svg>
    );
  }
  if (item.id === 'repisa') {
    return (
      <svg {...common}>
        <rect x="14" y="52" width="68" height="8" rx="3" fill="#C79F80" />
        <rect x="14" y="60" width="68" height="3" rx="1.5" fill="#A97858" />
        <path d="M24 60 L28 72 M72 60 L68 72" stroke="#A97858" strokeWidth="4" strokeLinecap="round" />
        <rect x="28" y="33" width="9" height="19" rx="1.5" fill="#C96D52" />
        <rect x="39" y="38" width="8" height="14" rx="1.5" fill="#72B4E8" />
        <path d="M58 52 C54 44 58 38 64 36 C66 43 64 49 58 52Z" fill="#7FAE7A" />
      </svg>
    );
  }
  if (item.id === 'pizarra_corcho') {
    return (
      <svg {...common}>
        <rect x="12" y="18" width="72" height="60" rx="5" fill="#B98A62" />
        <rect x="18" y="24" width="60" height="48" rx="3" fill="#C79A70" />
        <rect x="23" y="29" width="25" height="19" rx="2" fill="#FFF6E6" transform="rotate(-4 35 38)" />
        <rect x="51" y="34" width="22" height="16" rx="2" fill="#F3E4F6" transform="rotate(5 62 42)" />
        <rect x="30" y="52" width="30" height="15" rx="2" fill="#E8F3E2" transform="rotate(2 45 59)" />
        {[[26, 32], [55, 37], [34, 55]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill={['#C96D52', '#72B4E8', '#F2C14E'][i]} />)}
      </svg>
    );
  }
  if (item.id === 'reloj_pared') {
    return (
      <svg {...common}>
        <circle cx="48" cy="48" r="34" fill="#C79F80" />
        <circle cx="48" cy="48" r="28" fill="#FFF9F1" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i * Math.PI) / 6;
          return <circle key={i} cx={48 + Math.sin(a) * 23} cy={48 - Math.cos(a) * 23} r="1.8" fill="#8A6A58" />;
        })}
        <path d="M48 48 L48 30" stroke="#5A433A" strokeWidth="3" strokeLinecap="round" />
        <path d="M48 48 L61 56" stroke="#C96D52" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="48" cy="48" r="3" fill="#5A433A" />
      </svg>
    );
  }
  if (item.id === 'computerMouse') {
    return (
      <svg {...common}>
        <rect x="31" y="16" width="34" height="64" rx="17" fill="#F4EDE5" stroke="#A98E79" strokeWidth="2.5" />
        <path d="M48 17 V45" stroke="#A98E79" strokeWidth="2" />
        <rect x="45.5" y="24" width="5" height="11" rx="2.5" fill="#C96D52" />
        <path d="M32 45 H64" stroke="#D8C9B8" strokeWidth="1.6" />
      </svg>
    );
  }
  if (item.thumbPath) {
    return <img src={item.thumbPath} alt={item.nombre} className="max-h-full max-w-full object-contain p-1.5" loading="lazy" decoding="async" draggable={false} />;
  }
  return <span className="px-3 text-center text-sm font-medium" style={{ color: '#7A6257' }}>{item.nombre}</span>;
}

function Swatch({ base, accent, active, label, onClick }: {
  base: string;
  accent?: string;
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="h-11 w-11 rounded-full border-2 transition-transform active:scale-95"
      style={{
        background: accent ? `linear-gradient(135deg, ${base} 0%, ${base} 48%, ${accent} 52%, ${accent} 100%)` : base,
        borderColor: active ? '#C96D52' : '#D9CBB8',
        boxShadow: active ? '0 0 0 2px #FAF4EC inset' : 'none',
      }}
    />
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-sm font-semibold" style={{ color: '#3B2F2A' }}>{children}</h3>
  );
}

function SurfaceEditor() {
  const surfaces = useRoomStore((s) => s.surfaces);
  const setSurfaces = useRoomStore((s) => s.setSurfaces);

  const applyFloorStyle = (style: FloorStyleId) => {
    const first = floorColors(style)[0];
    setSurfaces({ floorStyle: style, floorColor: first?.id ?? 'nordico' });
  };
  const applyWallStyle = (style: WallStyleId) => {
    const first = wallColors(style)[0];
    if (first) setSurfaces(wallTargetPatch(surfaces.wallTarget, style, first.id));
  };
  const applyWallColor = (color: string) => {
    setSurfaces(wallTargetPatch(surfaces.wallTarget, surfaces.wallStyle, color));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border bg-white/70 p-4" style={{ borderColor: '#E6D8C8' }}>
        <SectionTitle>Pisos</SectionTitle>
        <p className="mb-3 text-xs" style={{ color: '#7A6257' }}>Elegí el dibujo y después el tono.</p>
        <div className="flex flex-wrap gap-2">
          {FLOOR_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => applyFloorStyle(style.id)}
              className="min-h-[44px] rounded-xl border px-3 text-xs font-semibold"
              style={{
                backgroundColor: surfaces.floorStyle === style.id ? '#C96D52' : '#FFF9F3',
                color: surfaces.floorStyle === style.id ? '#FFF8F3' : '#3B2F2A',
                borderColor: surfaces.floorStyle === style.id ? '#C96D52' : '#D9CBB8',
              }}
            >
              {style.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {floorColors(surfaces.floorStyle).map((color) => (
            <Swatch
              key={color.id}
              base={color.base}
              accent={color.accent}
              label={color.label}
              active={surfaces.floorColor === color.id}
              onClick={() => setSurfaces({ floorColor: color.id })}
            />
          ))}
          <span className="text-xs" style={{ color: '#6F5A50' }}>
            {floorColors(surfaces.floorStyle).find((c) => c.id === surfaces.floorColor)?.label}
          </span>
        </div>
      </section>

      <section className="rounded-2xl border bg-white/70 p-4" style={{ borderColor: '#E6D8C8' }}>
        <SectionTitle>Paredes</SectionTitle>
        <p className="mb-2 text-xs" style={{ color: '#7A6257' }}>
          ¿A cuál pared aplicamos el cambio? <strong>{WALL_TARGETS.find((t) => t.id === surfaces.wallTarget)?.label}</strong>
        </p>
        <div className="mb-3 flex flex-wrap gap-2">
          {WALL_TARGETS.map((target) => (
            <button
              key={target.id}
              type="button"
              onClick={() => setSurfaces({ wallTarget: target.id })}
              className="min-h-[44px] rounded-xl border px-2.5 text-xs font-semibold"
              style={{
                backgroundColor: surfaces.wallTarget === target.id ? '#8A6A5A' : '#FFF9F3',
                color: surfaces.wallTarget === target.id ? '#FFF8F3' : '#3B2F2A',
                borderColor: surfaces.wallTarget === target.id ? '#8A6A5A' : '#D9CBB8',
              }}
            >
              {target.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {WALL_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => applyWallStyle(style.id)}
              className="min-h-[44px] rounded-xl border px-3 text-xs font-semibold"
              style={{
                backgroundColor: surfaces.wallStyle === style.id ? '#C96D52' : '#FFF9F3',
                color: surfaces.wallStyle === style.id ? '#FFF8F3' : '#3B2F2A',
                borderColor: surfaces.wallStyle === style.id ? '#C96D52' : '#D9CBB8',
              }}
            >
              {style.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {wallColors(surfaces.wallStyle).map((color) => (
            <Swatch
              key={color.id}
              base={color.base}
              accent={color.accent}
              label={color.label}
              active={surfaces.wallColor === color.id}
              onClick={() => applyWallColor(color.id)}
            />
          ))}
          <span className="text-xs" style={{ color: '#6F5A50' }}>
            {wallColors(surfaces.wallStyle).find((c) => c.id === surfaces.wallColor)?.label}
          </span>
        </div>
      </section>

      <section className="rounded-2xl border bg-white/70 p-4 lg:col-span-2" style={{ borderColor: '#E6D8C8' }}>
        <SectionTitle>Ventana fija</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 text-xs font-medium" style={{ color: '#7A6257' }}>Cortinas</span>
            <div className="flex flex-wrap items-center gap-2">
              {CURTAIN_COLORS.map((color) => (
                <Swatch
                  key={color.id}
                  base={color.hex}
                  label={color.label}
                  active={surfaces.curtainColor === color.id}
                  onClick={() => setSurfaces({ curtainColor: color.id })}
                />
              ))}
              <span className="text-xs" style={{ color: '#6F5A50' }}>
                {CURTAIN_COLORS.find((c) => c.id === surfaces.curtainColor)?.label}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 text-xs font-medium" style={{ color: '#7A6257' }}>Marco</span>
            <div className="flex flex-wrap items-center gap-2">
              {WINDOW_FRAMES.map((frame) => (
                <Swatch
                  key={frame.id}
                  base={frame.hex}
                  label={frame.label}
                  active={surfaces.windowFrame === frame.id}
                  onClick={() => setSurfaces({ windowFrame: frame.id })}
                />
              ))}
              <span className="text-xs" style={{ color: '#6F5A50' }}>
                {WINDOW_FRAMES.find((f) => f.id === surfaces.windowFrame)?.label}
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs" style={{ color: '#8A7568' }}>
          Los cambios se guardan solos y se mantienen al recargar, incluso sin iniciar sesión.
        </p>
      </section>
    </div>
  );
}

function BookshelfStyleEditor() {
  const styleId = useLibraryStore((s) => s.bookshelfStyle);
  const color = useLibraryStore((s) => s.bookshelfColor);
  const setBookshelfStyle = useLibraryStore((s) => s.setBookshelfStyle);
  const style = SHELF_STYLES[styleId];
  const activeColor = style.colorVariants.some((v) => v.id === color) ? color : style.defaultColor;

  return (
    <div className="grid gap-4">
      <section className="rounded-2xl border bg-white/70 p-4" style={{ borderColor: '#E6D8C8' }}>
        <SectionTitle>Estilo de tu biblioteca 3D</SectionTitle>
        <p className="mb-3 text-xs" style={{ color: '#6F5A50' }}>
          Elegí la estructura: tus libros se acomodan y se apoyan solos en los tableros, sin huecos obligatorios.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BOOKSHELF_STYLE_IDS.map((id) => {
            const s = SHELF_STYLES[id];
            const active = styleId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setBookshelfStyle(id, s.defaultColor)}
                className="min-h-[76px] rounded-2xl border p-3 text-left transition-colors"
                style={{
                  backgroundColor: active ? '#FCEFE4' : '#FFF9F3',
                  borderColor: active ? '#C96D52' : '#E6D8C8',
                  boxShadow: active ? '0 0 0 1px #C96D52' : 'none',
                }}
                aria-pressed={active}
              >
                <p className="text-sm font-semibold" style={{ color: '#3B2F2A' }}>{s.label}</p>
                <p className="mt-0.5 text-[11px]" style={{ color: '#7A6257' }}>{s.description}</p>
                <p className="mt-1 text-[10px] font-medium" style={{ color: '#9A7563' }}>
                  {s.shelvesY.length} {s.shelvesY.length === 1 ? 'nivel' : 'niveles'}
                </p>
              </button>
            );
          })}
        </div>
      </section>
      <section className="rounded-2xl border bg-white/70 p-4" style={{ borderColor: '#E6D8C8' }}>
        <SectionTitle>Color del estilo «{style.shortLabel}»</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {style.colorVariants.map((variant) => {
            const active = activeColor === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => setBookshelfStyle(styleId, variant.id)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: active ? '#FCEFE4' : '#FFF9F3',
                  borderColor: active ? '#C96D52' : '#E6D8C8',
                  color: '#3B2F2A',
                }}
                aria-pressed={active}
              >
                <span
                  className="h-5 w-5 rounded-full border"
                  style={{ backgroundColor: variant.tint ?? '#C79F80', borderColor: '#D9CBB8' }}
                />
                {variant.label}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs" style={{ color: '#8A7568' }}>
          Los otros muebles «Biblioteca ... (decorativa)» son solo decoración y no muestran tus libros.
        </p>
      </section>
    </div>
  );
}

export function FurnitureShopModal({ onClose, initialTab = 'todo' }: { onClose: () => void; initialTab?: ShopTab }) {
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [query, setQuery] = useState('');
  const [chosenVariant, setChosenVariant] = useState<Record<string, string>>({});
  const pickCatalogItem = useRoomStore((s) => s.pickCatalogItem);
  const setMode = useRoomStore((s) => s.setMode);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((item) => {
      if (tab !== 'todo' && tab !== 'superficies' && item.categoria !== tab) return false;
      if (!q) return true;
      const hay = `${item.nombre} ${item.descripcion} ${locationTag(item)} ${item.categoria}`.toLowerCase();
      return hay.includes(q);
    });
  }, [tab, query]);

  const place = (item: CatalogItem) => {
    const variant = chosenVariant[item.id] ?? item.defaultColor ?? item.colorVariants?.[0]?.id;
    setMode('editar');
    pickCatalogItem(item.id, variant);
    onClose();
  };

  const isSurfaces = tab === 'superficies';
  const isStyles = tab === 'estilos-biblioteca';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/20 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="flex h-[min(92dvh,860px)] max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[28px] shadow-2xl sm:rounded-[28px]"
        style={{ background: 'linear-gradient(160deg, rgba(255,251,246,0.80), rgba(246,232,220,0.50))', border: '1px solid rgba(255,255,255,0.65)', boxShadow: '0 24px 70px rgba(74,52,38,0.20), inset 0 1px 0 rgba(255,255,255,0.9)', backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)', color: '#3B2F2A' }}
      >
        <div className="sticky top-0 z-10 px-4 py-4 sm:px-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.45)', background: 'linear-gradient(180deg, rgba(255,252,248,0.55), rgba(255,252,248,0.15))' }}>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: '#8A6A5A' }}>
              {isStyles ? 'Tu biblioteca' : isSurfaces ? 'Personalizar habitación' : 'Tienda de muebles'}
            </p>
            <h2 className="mt-1 text-xl font-semibold sm:text-2xl" style={{ color: '#3B2F2A' }}>
              {isStyles ? 'Estilos de biblioteca' : isSurfaces ? 'Pisos, paredes y ventana' : 'Elegí una pieza para tu oficina'}
            </h2>
            <p className="mt-1 text-sm" style={{ color: '#6F5A50' }}>
              {isStyles
                ? 'Cinco estructuras con medidas propias. Tus libros se reacomodan al instante.'
                : isSurfaces
                  ? 'Probá combinaciones hasta que se sienta tuya. Todo se guarda automáticamente.'
                  : 'Sin precios, sin monedas. Solo cosas lindas para acomodar a tu ritmo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-[1.03] active:scale-[0.98]"
            style={{ background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#3B2F2A' }}
            aria-label="Cerrar tienda"
            title="Cerrar"
          >
            <X size={20} />
          </button>
          </div>

          <div className="mt-3 flex flex-col gap-3">
            {!isSurfaces && (
              <label className="flex min-h-[48px] items-center gap-2 rounded-2xl px-3" style={{ background: 'rgba(255,255,255,0.42)', border: '1px solid rgba(255,255,255,0.6)' }}>
                <Search size={18} style={{ color: '#8A6A5A' }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por nombre (ej. sillón, lámpara, escritorio...)"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-[#9A857A]"
                  style={{ color: '#3B2F2A' }}
                  aria-label="Buscar mueble"
                />
              </label>
            )}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {TABS.map((t) => {
                const active = t.id === tab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors"
                    style={{
                      background: active ? 'linear-gradient(135deg, #C96D52, #D8846B)' : 'rgba(255,255,255,0.38)',
                      color: active ? '#FFF8F3' : '#3B2F2A',
                      borderColor: active ? 'rgba(201,109,82,0.4)' : 'rgba(255,255,255,0.6)',
                      boxShadow: active ? '0 8px 16px rgba(201,109,82,0.2)' : 'inset 0 1px 0 rgba(255,255,255,0.7)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {isStyles ? (
            <BookshelfStyleEditor />
          ) : isSurfaces ? (
            <SurfaceEditor />
          ) : items.length === 0 ? (
            <div className="rounded-2xl p-6 text-center text-sm" style={{ background: 'rgba(255,255,255,0.35)', border: '1px solid rgba(255,255,255,0.55)', color: '#6F5A50' }}>
              No encontré muebles con ese nombre. Probá con otra palabra.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {items.map((item) => {
                const selected = chosenVariant[item.id] ?? item.defaultColor ?? item.colorVariants?.[0]?.id ?? 'natural';
                return (
                  <article
                    key={item.id}
                    className="flex min-w-0 flex-col rounded-2xl p-2.5 transition-all hover:-translate-y-0.5"
                    style={{ background: 'rgba(255,252,248,0.52)', border: '1px solid rgba(255,255,255,0.62)', boxShadow: '0 8px 20px rgba(74,52,38,0.06)' }}
                  >
                    <div
                      className="flex aspect-square items-center justify-center overflow-hidden rounded-xl"
                      style={{ background: 'linear-gradient(160deg, rgba(255,250,244,0.85) 0%, rgba(241,228,214,0.7) 100%)', border: '1px solid rgba(255,255,255,0.5)' }}
                    >
                      <ShopThumb item={item} />
                    </div>

                    <div className="mt-3 min-w-0">
                      <p className="text-sm font-semibold leading-snug" style={{ color: '#3B2F2A' }}>
                        {item.nombre}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: '#F1E3D5', color: '#6F5A50' }}>
                          {locationTag(item)}
                        </span>
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: '#F1E3D5', color: '#6F5A50' }}>
                          {sizeLabel(item)}
                        </span>
                        {item.id.startsWith('bookcase') && (
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: '#E5ECE3', color: '#456045' }}>
                            Decorativo
                          </span>
                        )}
                      </div>
                    </div>

                    {item.colorVariants && item.colorVariants.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1.5 text-[11px] font-medium" style={{ color: '#7A6257' }}>Color</p>
                        <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {item.colorVariants.map((variant) => {
                            const active = selected === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() => setChosenVariant((prev) => ({ ...prev, [item.id]: variant.id }))}
                                className="h-8 w-8 rounded-full border-2"
                                style={{
                                  backgroundColor: variant.tint ?? '#E7D8C8',
                                  borderColor: active ? '#C96D52' : '#D9CBB8',
                                  boxShadow: active ? '0 0 0 2px #FAF4EC inset' : 'none',
                                }}
                                aria-label={`Color ${variant.label} para ${item.nombre}`}
                                title={variant.label}
                              />
                            );
                          })}
                        </div>
                        <p className="mt-1 text-[11px]" style={{ color: '#7A6257' }}>
                          {item.colorVariants.find((v) => v.id === selected)?.label ?? 'Natural'}
                        </p>
                      </div>
                    )}

                    <div className="mt-auto pt-3">
                      <button
                        type="button"
                        onClick={() => place(item)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-3 text-sm font-semibold transition-transform hover:-translate-y-[1px] active:scale-[0.99]"
                        style={{ background: 'linear-gradient(135deg, #C96D52, #D8846B)', color: '#FFF8F3', boxShadow: '0 8px 16px rgba(201,109,82,0.20)' }}
                      >
                        Colocar en la habitación
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
