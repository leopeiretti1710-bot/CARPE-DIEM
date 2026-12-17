import { Move, RotateCw, Trash2, X } from 'lucide-react';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';

export function ItemContextBar() {
  const mode = useRoomStore((s) => s.mode);
  const selectedId = useRoomStore((s) => s.selectedId);
  const items = useRoomStore((s) => s.items);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const startMoveSelected = useRoomStore((s) => s.startMoveSelected);
  const rotateSelected = useRoomStore((s) => s.rotateSelected);
  const removeSelected = useRoomStore((s) => s.removeSelected);
  const selectItem = useRoomStore((s) => s.selectItem);
  const cancelPlacement = useRoomStore((s) => s.cancelPlacement);

  if (mode !== 'editar' || !selectedId) return null;
  const item = items.find((i) => i.id === selectedId);
  if (!item) return null;
  const def = CATALOG_BY_ID[item.type];
  const isMoving = movingItemId === selectedId;

  return (
    <div className="pointer-events-none absolute bottom-28 left-1/2 z-20 -translate-x-1/2 px-4">
      <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
        <div className="mr-1 border-r border-[#EFE6EE] pr-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#A08F9B]">Seleccionado</p>
          <p className="text-sm font-semibold text-[#5C4A58]">{def.nombre}</p>
        </div>

        {isMoving ? (
          <button
            type="button"
            onClick={cancelPlacement}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F1F6] px-3 py-2 text-sm font-medium text-[#6E6570] hover:bg-[#F0E8EF]"
            title="Cancelar movimiento"
          >
            <X size={16} />
            Cancelar
          </button>
        ) : (
          <button
            type="button"
            onClick={startMoveSelected}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3FAFA] px-3 py-2 text-sm font-medium text-[#2F6F6A] hover:bg-[#E6F6F4]"
            title="Mover este mueble"
          >
            <Move size={16} />
            Mover
          </button>
        )}

        <button
          type="button"
          onClick={rotateSelected}
          disabled={isMoving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F5FF] px-3 py-2 text-sm font-medium text-[#5E5490] hover:bg-[#EFEBFF] disabled:cursor-not-allowed disabled:opacity-50"
          title="Rotar 90° (R)"
        >
          <RotateCw size={16} />
          Rotar
        </button>

        <button
          type="button"
          onClick={removeSelected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF5F6] px-3 py-2 text-sm font-medium text-[#B85C6A] hover:bg-[#FFECEF]"
          title="Quitar este mueble"
        >
          <Trash2 size={16} />
          Quitar
        </button>

        <button
          type="button"
          onClick={() => selectItem(null)}
          className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#8A7A86] hover:bg-[#F7F1F6]"
          aria-label="Deseleccionar"
          title="Deseleccionar"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
