import { useCallback, useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore, type PlacedFurniture } from '../../store/useRoomStore';
import { cellToWorldCenter, getFootprint, rotateFootprint } from '../../utils/grid';
import { DeskModel } from './models/DeskModel';
import { ChairModel } from './models/ChairModel';
import { RugModel } from './models/RugModel';

type Props = {
  item: PlacedFurniture;
};

export function FurnitureItem({ item }: Props) {
  const mode = useRoomStore((s) => s.mode);
  const selectedId = useRoomStore((s) => s.selectedId);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const selectItem = useRoomStore((s) => s.selectItem);
  const [hovered, setHovered] = useState(false);

  const def = CATALOG_BY_ID[item.type];
  const isSelected = selectedId === item.id;
  const isMoving = movingItemId === item.id;

  const position = useMemo(() => {
    const { width, depth } = rotateFootprint(def.ancho, def.profundidad, item.rotation);
    return cellToWorldCenter(item.x, item.z, width, depth);
  }, [def.ancho, def.profundidad, item.rotation, item.x, item.z]);

  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const isPlacing = !!activeCatalogId || !!movingItemId;

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (mode !== 'editar') return;
      // Durante colocación/movimiento, dejar que el click llegue al piso
      if (isPlacing) return;
      e.stopPropagation();
      selectItem(item.id);
    },
    [mode, isPlacing, selectItem, item.id],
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

  // Cuando el ítem está siendo movido, lo mostramos semitransparente en su lugar original
  const ghostProps = isMoving ? { ghost: true, valid: true } : { ghost: false, valid: true };

  const content = (() => {
    switch (item.type) {
      case 'escritorio':
        return <DeskModel {...ghostProps} />;
      case 'silla':
        return <ChairModel {...ghostProps} />;
      case 'alfombra':
        return <RugModel {...ghostProps} />;
      default:
        return null;
    }
  })();

  // Anillo/indicador de selección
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
          <meshBasicMaterial
            color={isSelected ? '#6EE7D8' : '#FFFFFF'}
            transparent
            opacity={isSelected ? 0.35 : 0.2}
            depthWrite={false}
          />
        </mesh>
      )}
      {isSelected && !isMoving && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <ringGeometry args={[Math.min(ringW, ringD) * 0.18, Math.min(ringW, ringD) * 0.22, 32]} />
          <meshBasicMaterial color="#2EC4B6" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
