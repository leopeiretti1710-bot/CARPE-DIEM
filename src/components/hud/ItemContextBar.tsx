import type { CSSProperties } from 'react';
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

  const panel: CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,251,246,0.76), rgba(246,232,220,0.44))',
    border: '1px solid rgba(255,255,255,0.65)',
    boxShadow: '0 16px 36px rgba(74,52,38,0.16), inset 0 1px 0 rgba(255,255,255,0.9)',
    backdropFilter: 'blur(18px)',
    WebkitBackdropFilter: 'blur(18px)',
  };
  const btn = 'inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3 text-sm font-medium transition-transform hover:-translate-y-[1px] active:scale-[0.99]';

  return (
    <div className="pointer-events-none absolute bottom-28 left-1/2 z-20 -translate-x-1/2 px-4">
      <div className="pointer-events-auto flex items-center gap-2 rounded-[24px] px-3 py-2" style={panel}>
        <div className="mr-1 pr-3" style={{ borderRight: '1px solid rgba(90,67,58,0.12)' }}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#9A8478' }}>Seleccionado</p>
          <p className="text-sm font-semibold" style={{ color: '#3B2F2A' }}>{def.nombre}</p>
        </div>

        {isMoving ? (
          <button type="button" onClick={cancelPlacement} className={btn} style={{ background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#6E5A50' }} title="Cancelar movimiento">
            <X size={16} /> Cancelar
          </button>
        ) : (
          <button type="button" onClick={startMoveSelected} className={btn} style={{ background: 'rgba(201,109,82,0.10)', border: '1px solid rgba(201,109,82,0.16)', color: '#A85A43' }} title="Mover este mueble">
            <Move size={16} /> Mover
          </button>
        )}

        <button type="button" onClick={rotateSelected} disabled={isMoving} className={btn + ' disabled:cursor-not-allowed disabled:opacity-50'} style={{ background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#5A433A' }} title="Rotar 90? (R)">
          <RotateCw size={16} /> Rotar
        </button>

        <button type="button" onClick={removeSelected} className={btn} style={{ background: 'rgba(180,90,90,0.08)', border: '1px solid rgba(180,90,90,0.14)', color: '#A14E42' }} title="Quitar este mueble">
          <Trash2 size={16} /> Quitar
        </button>

        <button type="button" onClick={() => selectItem(null)} className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-full" style={{ color: '#8A7568', background: 'rgba(255,255,255,0.35)' }} aria-label="Deseleccionar" title="Deseleccionar">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
