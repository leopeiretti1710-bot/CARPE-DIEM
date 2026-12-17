import { useMemo } from 'react';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';
import { cellToWorldCenter, rotateFootprint } from '../../utils/grid';
import { LibraryShelfModel } from './models/LibraryShelfModel';
import { CalendarModel3D } from './models/CalendarModel3D';

export function PlacementGhost() {
  const ghost = useRoomStore((s) => s.ghost);

  const position = useMemo(() => {
    if (!ghost) return [0, 0, 0] as [number, number, number];
    const def = CATALOG_BY_ID[ghost.type];
    const { width, depth } = rotateFootprint(def.ancho, def.profundidad, ghost.rotation);
    return cellToWorldCenter(ghost.x, ghost.z, width, depth);
  }, [ghost]);

  if (!ghost) return null;

  return (
    <group position={position} rotation={[0, -(ghost.rotation * Math.PI) / 180, 0]}>
      {ghost.type === 'biblioteca' ? (
        <LibraryShelfModel ghost valid={ghost.valid} />
      ) : (
        <CalendarModel3D ghost valid={ghost.valid} />
      )}
    </group>
  );
}
