import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CATALOG_BY_ID } from '../../data/catalog';
import { useRoomStore, type PlacedFurniture } from '../../store/useRoomStore';
import { getFootprint, getPlacementWorldPosition, type GridPlacement } from '../../utils/grid';
import { useReducedMotion } from '../../lib/motion';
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
  const group = useRef<THREE.Group>(null);
  const pop = useRef(0);
  const [hovered, setHovered] = useState(false);
  const reducedMotion = useReducedMotion();

  const def = CATALOG_BY_ID[item.type];
  const isSelected = selectedId === item.id;
  const isMoving = movingItemId === item.id;
  const isPlacing = !!activeCatalogId || !!movingItemId;

  const position = useMemo(() => {
    const placement: GridPlacement = { type: item.type, x: item.x, z: item.z, rotation: item.rotation };
    return getPlacementWorldPosition(placement, def);
  }, [def, item.id, item.type, item.x, item.z, item.rotation]);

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
      if (isPlacing) return;
      e.stopPropagation();
      setHovered(true);
    },
    [isPlacing],
  );

  const handleOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
  }, []);

  useEffect(() => {
    if (!reducedMotion) pop.current = 1;
  }, [item.id, isMoving, isSelected, reducedMotion]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (reducedMotion) {
      g.scale.setScalar(1);
      g.rotation.x = 0;
      return;
    }
    const bounce = pop.current > 0 ? 1 + Math.sin((1 - pop.current) * Math.PI) * 0.06 : 1;
    const target = (hovered ? 1.025 : 1) * bounce;
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, target, 9, delta));
    pop.current = Math.max(0, pop.current - delta * 2.6);
    const tilt = item.type === 'calendario' && mode === 'habitacion' && hovered ? -0.045 : 0;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tilt, 8, delta);
  });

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
      ref={group}
      position={position}
      rotation={[0, -(item.rotation * Math.PI) / 180, 0]}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {content}
      {def.capa === 'floor' && (isSelected || (hovered && mode === 'editar' && !movingItemId)) && !isMoving && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <planeGeometry args={[ringW, ringD]} />
          <meshBasicMaterial
            color={isSelected ? '#6EE7D8' : '#FFFFFF'}
            transparent
            opacity={isSelected ? 0.35 : 0.2}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
