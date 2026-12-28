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
import { ModelAssetWrapper } from './ModelAssetWrapper';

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
  const items = useRoomStore((s) => s.items);
  const focusMode = useRoomStore((s) => s.focusMode);
  const group = useRef<THREE.Group>(null);
  const pop = useRef(0);
  const [hovered, setHovered] = useState(false);
  const reducedMotion = useReducedMotion();

  const def = CATALOG_BY_ID[item.type];
  const isSelected = selectedId === item.id;
  const isMoving = movingItemId === item.id;
  const isPlacing = !!activeCatalogId || !!movingItemId;

  const position = useMemo(() => {
    if (def.capa === 'surface' && item.parentId) {
      const host = items.find((i) => i.id === item.parentId);
      if (host) {
        const hostDef = CATALOG_BY_ID[host.type];
        const hostPos = getPlacementWorldPosition(host, hostDef);
        const rot = (host.rotation * Math.PI) / 180;
        const ox = item.surfaceOffsetX ?? 0;
        const oz = item.surfaceOffsetZ ?? 0;
        const wx = ox * Math.cos(rot) + oz * Math.sin(rot);
        const wz = -ox * Math.sin(rot) + oz * Math.cos(rot);
        // altura aproximada por tipo de host
        const hostH = hostDef.id === 'desk' || hostDef.id === 'deskCorner' ? 0.76
          : hostDef.id.includes('cabinetTelevision') ? 0.6
          : hostDef.id.includes('tableCoffee') ? 0.42
          : hostDef.id === 'tableRound' ? 0.72
          : 0.78;
        return [hostPos[0] + wx, hostH, hostPos[2] + wz] as [number, number, number];
      }
    }
    const placement: GridPlacement = { type: item.type, x: item.x, z: item.z, rotation: item.rotation };
    return getPlacementWorldPosition(placement, def);
  }, [def, item, items]);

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
      if (mode === 'habitacion' && (item.type === 'biblioteca' || item.type === 'calendario')) {
        document.body.style.cursor = 'pointer';
      }
    },
    [isPlacing, mode, item.type],
  );

  const handleOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = '';
  }, []);

  useEffect(() => {
    if (!reducedMotion) pop.current = 1;
  }, [item.id, isMoving, isSelected, reducedMotion]);

  useEffect(() => () => { document.body.style.cursor = ''; }, []);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const interactive = mode === 'habitacion' && (item.type === 'biblioteca' || item.type === 'calendario');
    if (reducedMotion) {
      g.scale.setScalar(1);
      g.rotation.x = 0;
      return;
    }
    const bounce = pop.current > 0 ? 1 + Math.sin((1 - pop.current) * Math.PI) * 0.06 : 1;
    const hoverScale = interactive && hovered ? 1.045 : hovered ? 1.025 : 1;
    const target = hoverScale * bounce;
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, target, 9, delta));
    pop.current = Math.max(0, pop.current - delta * 2.6);
    const tilt =
      item.type === 'calendario' && interactive && hovered ? -0.06
      : item.type === 'biblioteca' && interactive && hovered ? -0.02
      : 0;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tilt, 8, delta);
  });

  // Ocultar muebles que tapan el foco (heurística simple por posición)
  let occluded = false;
  if (focusMode === 'biblioteca' && item.type !== 'biblioteca') {
    // desk/chair/laptop area in front of shelf
    if (position[2] > -1.2 && position[0] > -0.5 && position[0] < 3.0) occluded = true;
  }
  if (focusMode === 'calendario' && item.type !== 'calendario') {
    if (position[0] < -1.0 && position[2] < 1.5) occluded = true;
  }
  const ghostProps = isMoving ? { ghost: true, valid: true } : { ghost: false, valid: true };
  const content =
    item.type === 'biblioteca' ? (
      <LibraryShelfModel {...ghostProps} colorVariant={item.colorVariant} bookshelfColor={item.bookshelfColor} />
    ) : item.type === 'calendario' ? (
      <CalendarModel3D {...ghostProps} colorVariant={item.colorVariant} />
    ) : (
      <ModelAssetWrapper item={def} colorVariant={item.colorVariant} {...ghostProps} />
    );

  const footprint = getFootprint(def, item);
  const ringW = footprint.width * 0.5 + 0.08;
  const ringD = footprint.depth * 0.5 + 0.08;
  const rot = def.capa === 'surface' && item.parentId
    ? -(((items.find((i) => i.id === item.parentId)?.rotation ?? 0) + item.rotation) * Math.PI) / 180
    : -(item.rotation * Math.PI) / 180;

  return (
    <group
      ref={group}
      position={position}
      rotation={[0, rot, 0]}
      onClick={occluded ? undefined : handleClick}
      onPointerOver={occluded ? undefined : handleOver}
      onPointerOut={occluded ? undefined : handleOut}
      visible={!occluded}
    >
      {content}
      {def.capa !== 'wall' && def.capa !== 'surface' && (isSelected || (hovered && mode === 'editar' && !movingItemId)) && !isMoving && (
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
      {mode === 'habitacion' && (item.type === 'biblioteca' || item.type === 'calendario') && hovered && !isMoving && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
            <ringGeometry args={[Math.max(ringW, ringD) * 0.52, Math.max(ringW, ringD) * 0.62, 48]} />
            <meshBasicMaterial color="#FFE9D8" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <pointLight position={[0, 1.2, 0.4]} intensity={0.9} distance={2.2} color="#FFDCC7" />
        </group>
      )}
    </group>
  );
}
