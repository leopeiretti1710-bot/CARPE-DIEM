import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CATALOG, type CatalogItem, type FurnitureCategory } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';

type TabId = 'todo' | FurnitureCategory;

const TABS: { id: TabId; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'mobiliario', label: 'Mobiliario' },
  { id: 'escritorio', label: 'Escritorio' },
  { id: 'pared', label: 'Pared' },
  { id: 'decoracion', label: 'Decoración' },
  { id: 'funcionales', label: 'Funcionales' },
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

export function FurnitureShopModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<TabId>('todo');
  const [query, setQuery] = useState('');
  const [chosenVariant, setChosenVariant] = useState<Record<string, string>>({});
  const pickCatalogItem = useRoomStore((s) => s.pickCatalogItem);
  const setMode = useRoomStore((s) => s.setMode);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((item) => {
      if (tab !== 'todo' && item.categoria !== tab) return false;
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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4">
      <div
        className="flex h-[min(92dvh,860px)] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{ backgroundColor: '#FAF4EC', borderColor: '#D9CBB8', color: '#3B2F2A' }}
      >
        <div className="flex items-start gap-3 border-b px-4 py-4 sm:px-5" style={{ borderColor: '#E6D8C8' }}>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: '#8A6A5A' }}>
              Tienda de muebles
            </p>
            <h2 className="mt-1 text-xl font-semibold sm:text-2xl" style={{ color: '#3B2F2A' }}>
              Elegí una pieza para tu oficina
            </h2>
            <p className="mt-1 text-sm" style={{ color: '#6F5A50' }}>
              Sin precios, sin monedas. Solo cosas lindas para acomodar a tu ritmo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-white/70"
            style={{ borderColor: '#D9CBB8', color: '#3B2F2A' }}
            aria-label="Cerrar tienda"
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="border-b px-4 py-3 sm:px-5" style={{ borderColor: '#E6D8C8' }}>
          <div className="flex flex-col gap-3">
            <label className="flex min-h-[48px] items-center gap-2 rounded-2xl border bg-white/75 px-3" style={{ borderColor: '#D9CBB8' }}>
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
            <div className="flex gap-2 overflow-x-auto pb-1">
              {TABS.map((t) => {
                const active = t.id === tab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="min-h-[42px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? '#C96D52' : '#FFF9F3',
                      color: active ? '#FFF8F3' : '#3B2F2A',
                      borderColor: active ? '#C96D52' : '#D9CBB8',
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
          {items.length === 0 ? (
            <div className="rounded-2xl border bg-white/60 p-6 text-center text-sm" style={{ borderColor: '#E6D8C8', color: '#6F5A50' }}>
              No encontré muebles con ese nombre. Probá con otra palabra.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((item) => {
                const selected = chosenVariant[item.id] ?? item.defaultColor ?? item.colorVariants?.[0]?.id ?? 'natural';
                return (
                  <article
                    key={item.id}
                    className="flex min-w-0 flex-col rounded-2xl border bg-white/75 p-3 shadow-sm"
                    style={{ borderColor: '#E6D8C8' }}
                  >
                    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl" style={{ backgroundColor: '#F3E9DD' }}>
                      {item.thumbPath ? (
                        <img
                          src={item.thumbPath}
                          alt={item.nombre}
                          className="h-full w-full object-contain p-2"
                          loading="lazy"
                          draggable={false}
                        />
                      ) : (
                        <div className="px-3 text-center text-sm font-medium" style={{ color: '#7A6257' }}>
                          {item.nombre}
                        </div>
                      )}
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
                      </div>
                    </div>

                    {item.colorVariants && item.colorVariants.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1.5 text-[11px] font-medium" style={{ color: '#7A6257' }}>Color</p>
                        <div className="flex flex-wrap gap-2">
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

                    <button
                      type="button"
                      onClick={() => place(item)}
                      className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold transition-transform active:scale-[0.99]"
                      style={{ backgroundColor: '#C96D52', color: '#FFF8F3' }}
                    >
                      Colocar en la habitación
                    </button>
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
