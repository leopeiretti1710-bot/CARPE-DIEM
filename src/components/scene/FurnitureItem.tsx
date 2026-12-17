import { useCallback, useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore, type PlacedFurniture } from '../../store/useRoomStore';
import { cellToWorldCenter, getFootprint, rotateFootprint } from '../../utils/grid';
import { LibraryShelfModel } from './models/LibraryShelfModel';
import { CalendarModel3D } from './models/CalendarModel3D';

type Props = {
  item: PlacedFurniture;
  onOpenLibrary?: () => void;
  onOpenCalendar?: () => void;
};

export function FurnitureItem({ item, onOpenLibrary, onOpenCalendar }: Props) {
  const mode = useRoomStore((s) => s.mode);
  const selectedId = useRoomStore((s) => s.selectedId);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const selectItem = useRoomStore((s) => s.selectItem);
  const [hovered, setHovered] = useState(false);

  const def = CATALOG_BY_ID[item.type];
  const isSelected = selectedId === item.id;
  const isMoving = movingItemId === item.id;
  const isPlacing = !!activeCatalogId || !!movingItemId;

  const position = useMemo(() => {
    const { width, depth } = rotateFootprint(def.ancho, def.profundidad, item.rotation);
    return cellToWorldCenter(item.x, item.z, width, depth);
  }, [def.ancho, def.profundidad, item.rotation, item.x, item.z]);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (mode !== 'editar') {
        e.stopPropagation();
        if (item.type === 'biblioteca') onOpenLibrary?.();
        if (item.type === 'calendario') onOpenCalendar?.();
        return;
      }
      if (isPlacing) return;
      e.stopPropagation();
      selectItem(item.id);
    },
    [mode, isPlacing, selectItem, item.id, item.type, onOpenLibrary, onOpenCalendar],
  );

  const handleOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (mode === 'editar' && !isPlacing) {
        e.stopPropagation();
        setHovered(true);
      }
    },
    [mode, isPlacing],
  );

  const handleOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
  }, []);

  const ghostProps = isMoving ? { ghost: true, valid: true } : { ghost: false, valid: true };
  const content =
    item.type === 'biblioteca' ? (
      <LibraryShelfModel {...ghostProps} />
    ) : (
      <CalendarModel3D {...ghostProps} />
    );

  const footprint = getFootprint(def, item);
  const ringW = footprint.width * 0.5 + 0.08;
  const ringD = footprint.depth * 0.5 + 0.08;

  return (
    <group
      position={position}
      rotation={[0, -(item.rotation * Math.PI) / 180, 0]}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {content}
      {(isSelected || (hovered && mode === 'editar' && !movingItemId)) && !isMoving && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <planeGeometry args={[ringW, ringD]} />
          <meshBasicMaterial color={isSelected ? '#6EE7D8' : '#FFFFFF'} transparent opacity={isSelected ? 0.35 : 0.2} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
