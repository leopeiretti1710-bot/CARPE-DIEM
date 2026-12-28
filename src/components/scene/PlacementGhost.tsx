import { useMemo } from 'react';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';
import { getPlacementWorldPosition } from '../../utils/grid';
import { LibraryShelfModel } from './models/LibraryShelfModel';
import { CalendarModel3D } from './models/CalendarModel3D';
import { ModelAssetWrapper } from './ModelAssetWrapper';

export function PlacementGhost() {
  const ghost = useRoomStore((s) => s.ghost);
  const items = useRoomStore((s) => s.items);

  const position = useMemo(() => {
    if (!ghost) return [0, 0, 0] as [number, number, number];
    const def = CATALOG_BY_ID[ghost.type];
    if (def.capa === 'surface' && ghost.parentId) {
      const host = items.find((i) => i.id === ghost.parentId);
      if (host) {
        const hostDef = CATALOG_BY_ID[host.type];
        const hostPos = getPlacementWorldPosition(host, hostDef);
        const rot = (host.rotation * Math.PI) / 180;
        const ox = ghost.surfaceOffsetX ?? 0;
        const oz = ghost.surfaceOffsetZ ?? 0;
        const wx = ox * Math.cos(rot) + oz * Math.sin(rot);
        const wz = -ox * Math.sin(rot) + oz * Math.cos(rot);
        // place slightly above host top estimate
        const hostH = hostDef.capa === 'floor' ? 0.8 : 0.5;
        return [hostPos[0] + wx, hostH, hostPos[2] + wz] as [number, number, number];
      }
    }
    return getPlacementWorldPosition(ghost, def);
  }, [ghost, items]);

  if (!ghost) return null;
  const def = CATALOG_BY_ID[ghost.type];
  const rot = def.capa === 'surface' && ghost.parentId
    ? -((items.find((i) => i.id === ghost.parentId)?.rotation ?? 0) * Math.PI) / 180 + -(ghost.rotation * Math.PI) / 180
    : -(ghost.rotation * Math.PI) / 180;

  return (
    <group position={position} rotation={[0, rot, 0]}>
      {ghost.type === 'biblioteca' ? (
        <LibraryShelfModel ghost valid={ghost.valid} />
      ) : ghost.type === 'calendario' ? (
        <CalendarModel3D ghost valid={ghost.valid} />
      ) : (
        <ModelAssetWrapper item={def} colorVariant={ghost.colorVariant} ghost valid={ghost.valid} />
      )}
    </group>
  );
}
