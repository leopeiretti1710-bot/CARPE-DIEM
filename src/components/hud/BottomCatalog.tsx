import { BookOpen, CalendarDays } from 'lucide-react';
import { CATALOG } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';

const ICONS: Record<string, typeof BookOpen> = {
  biblioteca: BookOpen,
  calendario: CalendarDays,
};

export function BottomCatalog() {
  const mode = useRoomStore((s) => s.mode);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const pickCatalogItem = useRoomStore((s) => s.pickCatalogItem);

  if (mode !== 'editar') return null;

  return (
    <div className="bottom-safe pointer-events-none absolute bottom-0 left-0 right-0 z-20 flex justify-center p-3 sm:p-4">
      <div className="pointer-events-auto w-full max-w-2xl rounded-3xl bg-white/94 px-4 py-3 shadow-lg backdrop-blur">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#5C4A58]">Catálogo</p>
          <p className="text-xs text-[#8A7A86]">
            Elegí un mueble y hacé clic en la grilla para colocarlo. <span className="font-medium">R</span> rota ·{' '}
            <span className="font-medium">Esc</span> cancela
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {CATALOG.map((item) => {
            const Icon = ICONS[item.id] ?? BookOpen;
            const active = activeCatalogId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pickCatalogItem(item.id)}
                className={`group flex min-h-[72px] items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-all ${
                  active
                    ? 'border-[#92E9E3] bg-[#92E9E3] text-[#1F5C58] shadow-inner'
                    : 'border-[#EFE6EE] bg-white text-[#5C4A58] hover:border-[#DCCCDC] hover:bg-[#FCFAFC]'
                }`}
                aria-pressed={active}
                title={item.descripcion}
              >
                <div
                  className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-white/60 text-[#1F5C58]' : 'bg-[#F7F1F6] text-[#8A6F80]'
                  }`}
                >
                  <Icon size={22} />
                </div>
                <div className="min-w-0">
                  {/* Sin truncate: el nombre completo siempre se ve, incluso en 360px. */}
                  <p className="whitespace-normal break-words text-sm font-semibold leading-tight">
                    {item.nombre}
                  </p>
                  <p className={`text-[11px] ${active ? 'text-[#2D6D68]' : 'text-[#9A8A96]'}`}>
                    {item.ancho}×{item.profundidad} celdas · {item.capa === 'wall' ? 'pared' : 'piso'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
