import { useMemo } from 'react';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';
import { cellToWorldCenter, rotateFootprint } from '../../utils/grid';
import { DeskModel } from './models/DeskModel';
import { ChairModel } from './models/ChairModel';
import { RugModel } from './models/RugModel';

export function PlacementGhost() {
  const ghost = useRoomStore((s) => s.ghost);

  const position = useMemo(() => {
    if (!ghost) return [0, 0, 0] as [number, number, number];
    const def = CATALOG_BY_ID[ghost.type];
    const { width, depth } = rotateFootprint(def.ancho, def.profundidad, ghost.rotation);
    return cellToWorldCenter(ghost.x, ghost.z, width, depth);
  }, [ghost]);

  if (!ghost) return null;

  const content = (() => {
    switch (ghost.type) {
      case 'escritorio':
        return <DeskModel ghost valid={ghost.valid} />;
      case 'silla':
        return <ChairModel ghost valid={ghost.valid} />;
      case 'alfombra':
        return <RugModel ghost valid={ghost.valid} />;
      default:
        return null;
    }
  })();

  return (
    <group position={position} rotation={[0, -(ghost.rotation * Math.PI) / 180, 0]}>
      {content}
    </group>
  );
}
