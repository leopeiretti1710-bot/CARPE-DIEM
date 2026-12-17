import { Armchair, LampDesk, RectangleHorizontal } from 'lucide-react';
import { CATALOG } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';

const ICONS: Record<string, typeof LampDesk> = {
  escritorio: LampDesk,
  silla: Armchair,
  alfombra: RectangleHorizontal,
};

export function BottomCatalog() {
  const mode = useRoomStore((s) => s.mode);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const pickCatalogItem = useRoomStore((s) => s.pickCatalogItem);

  if (mode !== 'editar') return null;

  return (
    <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 flex justify-center p-4">
      <div className="pointer-events-auto w-full max-w-2xl rounded-3xl bg-white/92 px-4 py-3 shadow-lg backdrop-blur">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#5C4A58]">Catálogo</p>
          <p className="text-xs text-[#8A7A86]">
            Elegí un mueble y hacé clic en la grilla para colocarlo. <span className="font-medium">R</span> rota ·{' '}
            <span className="font-medium">Esc</span> cancela
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {CATALOG.map((item) => {
            const Icon = ICONS[item.id] ?? LampDesk;
            const active = activeCatalogId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pickCatalogItem(item.id)}
                className={`group flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all ${
                  active
                    ? 'border-[#92E9E3] bg-[#92E9E3] text-[#1F5C58] shadow-inner'
                    : 'border-[#EFE6EE] bg-white text-[#5C4A58] hover:border-[#DCCCDC] hover:bg-[#FCFAFC]'
                }`}
                aria-pressed={active}
                title={item.descripcion}
              >
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-white/60 text-[#1F5C58]' : 'bg-[#F7F1F6] text-[#8A6F80]'
                  }`}
                >
                  <Icon size={22} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">{item.nombre}</p>
                  <p className={`truncate text-[11px] ${active ? 'text-[#2D6D68]' : 'text-[#9A8A96]'}`}>
                    {item.ancho}×{item.profundidad} celdas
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
