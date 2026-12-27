import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';
import { floorColors, wallColors } from '../../data/roomSurfaces';
import { configureSurfaceTexture, createFloorTexture, createWallTexture } from '../../lib/surfaceTextures';
import { useReducedMotion } from '../../lib/motion';
import { WindowModel3D } from './models/WindowModel3D';

const ROOM = 5;
const HALF = ROOM / 2; // 2.5
const WALL_H = 3;
const WALL_T = 0.22;

const noRaycast = () => {};

function FloatingMotes({ theme }: { theme: LightTheme }) {
  const group = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const data = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: -2.2 + ((i * 7) % 17) * 0.14,
        y: 0.35 + ((i * 11) % 13) * 0.1,
        z: 0.1 + ((i * 5) % 19) * 0.11,
        phase: i * 0.73,
        speed: 0.28 + (i % 4) * 0.07,
      })),
    [],
  );
  const geometry = useMemo(() => new THREE.SphereGeometry(0.012, 6, 6), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFF2CC',
        transparent: true,
        opacity: theme === 'noche' ? 0.08 : 0.55,
        depthWrite: false,
      }),
    [theme],
  );

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(({ clock }) => {
    if (!group.current || theme === 'noche' || reducedMotion) return;
    const t = clock.getElapsedTime();
    group.current.children.forEach((child, i) => {
      const mote = data[i];
      child.position.y = mote.y + Math.sin(t * mote.speed + mote.phase) * 0.09;
      child.position.x = mote.x + Math.cos(t * mote.speed * 0.7 + mote.phase) * 0.05;
    });
  });

  return (
    <group ref={group}>
      {data.map((mote, i) => (
        <mesh key={i} geometry={geometry} material={material} position={[mote.x, mote.y, mote.z]} raycast={noRaycast} />
      ))}
    </group>
  );
}

export function CutawayRoom() {
  const mode = useRoomStore((s) => s.mode);
  const theme = useRoomStore((s) => s.lightTheme);
  const surfaces = useRoomStore((s) => s.surfaces);
  const ghost = useRoomStore((s) => s.ghost);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const updateGhostFromPoint = useRoomStore((s) => s.updateGhostFromPoint);
  const confirmPlacement = useRoomStore((s) => s.confirmPlacement);
  const selectItem = useRoomStore((s) => s.selectItem);
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());

  const floorColor = useMemo(
    () => floorColors(surfaces.floorStyle).find((c) => c.id === surfaces.floorColor)
      ?? floorColors(surfaces.floorStyle)[0],
    [surfaces.floorStyle, surfaces.floorColor],
  );
  const leftColor = useMemo(
    () => wallColors(surfaces.leftWall.style).find((c) => c.id === surfaces.leftWall.color)
      ?? wallColors(surfaces.leftWall.style)[0],
    [surfaces.leftWall.style, surfaces.leftWall.color],
  );
  const backColor = useMemo(
    () => wallColors(surfaces.backWall.style).find((c) => c.id === surfaces.backWall.color)
      ?? wallColors(surfaces.backWall.style)[0],
    [surfaces.backWall.style, surfaces.backWall.color],
  );

  const floorTexture = useMemo(
    () => createFloorTexture(surfaces.floorStyle, floorColor?.base ?? '#DFB99B', floorColor?.accent),
    [surfaces.floorStyle, floorColor],
  );
  const leftTexture = useMemo(
    () => createWallTexture(surfaces.leftWall.style, leftColor?.base ?? '#E5C9EB', leftColor?.accent),
    [surfaces.leftWall.style, leftColor],
  );
  const backTexture = useMemo(
    () => createWallTexture(surfaces.backWall.style, backColor?.base ?? '#F6E4F8', backColor?.accent),
    [surfaces.backWall.style, backColor],
  );

  useEffect(() => {
    configureSurfaceTexture(floorTexture, maxAnisotropy);
    configureSurfaceTexture(leftTexture, maxAnisotropy);
    configureSurfaceTexture(backTexture, maxAnisotropy);
  }, [floorTexture, leftTexture, backTexture, maxAnisotropy]);

  const gridLines = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const p = -HALF + i * 0.5;
      points.push(p, 0.006, -HALF, p, 0.006, HALF);
      points.push(-HALF, 0.006, p, HALF, 0.006, p);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  }, []);

  // RoundedBoxGeometry mapea UVs distinto en cada cara; reproyectamos por normal para que
  // las rayas corran siempre verticales en ambas paredes y encajen sin costura en la esquina.
  const fixWallUVs = useCallback((mesh: THREE.Mesh) => {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    if (!pos || !norm || !uv) return;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(norm.getX(i));
      const ay = Math.abs(norm.getY(i));
      const az = Math.abs(norm.getZ(i));
      if (ay >= ax && ay >= az) {
        uv.setXY(i, pos.getX(i) / ROOM + 0.5, pos.getZ(i) / ROOM + 0.5);
      } else if (az >= ax) {
        uv.setXY(i, pos.getX(i) / ROOM + 0.5, 0.5 - pos.getY(i) / WALL_H);
      } else {
        uv.setXY(i, pos.getZ(i) / ROOM + 0.5, 0.5 - pos.getY(i) / WALL_H);
      }
    }
    uv.needsUpdate = true;
  }, []);

  useEffect(
    () => () => {
      floorTexture.dispose();
      backTexture.dispose();
      leftTexture.dispose();
      gridLines.dispose();
    },
    [floorTexture, backTexture, leftTexture, gridLines],
  );

  const handleFloorPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (mode !== 'editar') return;
      if (!activeCatalogId && !movingItemId) return;
      e.stopPropagation();
      updateGhostFromPoint(e.point.x, e.point.z);
    },
    [mode, activeCatalogId, movingItemId, updateGhostFromPoint],
  );

  const handleFloorClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (mode !== 'editar') return;
      e.stopPropagation();
      if (ghost && (activeCatalogId || movingItemId)) {
        updateGhostFromPoint(e.point.x, e.point.z);
        confirmPlacement();
        return;
      }
      selectItem(null);
    },
    [mode, ghost, activeCatalogId, movingItemId, updateGhostFromPoint, confirmPlacement, selectItem],
  );

  return (
    <group>
      {/* Losa con volumen de diorama en doble tono, siempre por debajo de Y=0 (sin z-fighting). */}
      <RoundedBox args={[ROOM + 0.06, 0.19, ROOM + 0.06]} radius={0.055} smoothness={4} position={[0, -0.105, 0]} receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color="#B98A6C" roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[ROOM - 0.1, 0.06, ROOM - 0.1]} radius={0.03} smoothness={4} position={[0, -0.23, 0]} receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color="#93654C" roughness={0.94} />
      </RoundedBox>
      {/* Una sola superficie texturizada en Y=0. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onPointerMove={handleFloorPointerMove}
        onClick={handleFloorClick}
      >
        <planeGeometry args={[ROOM, ROOM]} />
        <meshStandardMaterial map={floorTexture} color="#FFFFFF" roughness={0.88} metalness={0.02} />
      </mesh>

      {/* Paredes en L con textura suave y UVs verticales coherentes */}
      <RoundedBox
        args={[ROOM + WALL_T, WALL_H, WALL_T]}
        radius={0.035}
        smoothness={4}
        position={[-0.11, WALL_H / 2, -HALF - WALL_T / 2]}
        castShadow
        receiveShadow
        onUpdate={fixWallUVs}
      >
        <meshStandardMaterial map={backTexture} color="#FFFFFF" roughness={0.96} />
      </RoundedBox>
      <RoundedBox
        args={[WALL_T, WALL_H, ROOM + WALL_T]}
        radius={0.035}
        smoothness={4}
        position={[-HALF - WALL_T / 2, WALL_H / 2, -0.11]}
        castShadow
        receiveShadow
        onUpdate={fixWallUVs}
      >
        <meshStandardMaterial map={leftTexture} color="#FFFFFF" roughness={0.96} />
      </RoundedBox>
      <WindowModel3D
        theme={theme}
        curtainColor={surfaces.curtainColor}
        windowFrame={surfaces.windowFrame}
      />

      {/* Moldura superior y zócalos mate (sin brillo encandilante en Noche) */}
      <RoundedBox args={[ROOM + WALL_T + 0.04, 0.05, WALL_T + 0.04]} radius={0.024} position={[-0.11, WALL_H + 0.02, -HALF - WALL_T / 2]} castShadow>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, 0.05, ROOM + WALL_T + 0.04]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H + 0.02, -0.11]} castShadow>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, WALL_H + 0.04, 0.05]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H / 2, HALF + 0.01]} castShadow>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[0.05, WALL_H + 0.04, WALL_T + 0.04]} radius={0.024} position={[HALF + 0.01, WALL_H / 2, -HALF - WALL_T / 2]} castShadow>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.15, 0.055]} radius={0.02} position={[0, 0.075, -HALF + 0.027]} receiveShadow>
        <meshStandardMaterial color="#E5DACD" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.022, 0.075]} radius={0.01} position={[0, 0.16, -HALF + 0.035]} receiveShadow>
        <meshStandardMaterial color="#DED1C4" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.055, 0.15, ROOM]} radius={0.02} position={[-HALF + 0.027, 0.075, 0]} receiveShadow>
        <meshStandardMaterial color="#E5DACD" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.075, 0.022, ROOM]} radius={0.01} position={[-HALF + 0.035, 0.16, 0]} receiveShadow>
        <meshStandardMaterial color="#DED1C4" roughness={0.85} />
      </RoundedBox>

      {/* Haz de sol pintado, entrando desde la ventana hacia el piso */}
      {theme !== 'noche' && (
        <mesh position={[-0.95, 0.014, 1.05]} rotation={[-Math.PI / 2, 0, 0.42]} raycast={noRaycast}>
          <planeGeometry args={[1.9, 2.7]} />
          <meshBasicMaterial
            color={theme === 'tarde' ? '#FFD19A' : '#FFE9BE'}
            transparent
            opacity={theme === 'tarde' ? 0.2 : 0.13}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      <FloatingMotes theme={theme} />

      {mode === 'editar' && (
        <lineSegments geometry={gridLines} raycast={noRaycast}>
          <lineBasicMaterial color="#8A6F5C" transparent opacity={0.22} depthWrite={false} />
        </lineSegments>
      )}
      {mode === 'editar' && (activeCatalogId || movingItemId) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} onPointerMove={handleFloorPointerMove} onClick={handleFloorClick}>
          <planeGeometry args={[ROOM, ROOM]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
