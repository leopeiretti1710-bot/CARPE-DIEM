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

const noRaycast = () => null;

function makeAlphaTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** AO pintada: bandas alpha difusas en esquinas y zócalos, sin shadow map ni z-fighting. */
function makeAmbientOcclusionTextures() {
  const corner = makeAlphaTexture(128, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(78,52,38,0.20)');
    g.addColorStop(0.35, 'rgba(78,52,38,0.08)');
    g.addColorStop(1, 'rgba(78,52,38,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
  });
  const base = makeAlphaTexture(256, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(78,52,38,0)');
    g.addColorStop(0.65, 'rgba(78,52,38,0.05)');
    g.addColorStop(1, 'rgba(78,52,38,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  });
  const floorEdge = makeAlphaTexture(256, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(78,52,38,0.13)');
    g.addColorStop(0.45, 'rgba(78,52,38,0.05)');
    g.addColorStop(1, 'rgba(78,52,38,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  });
  return { corner, base, floorEdge };
}

/** Brillo cálido de la grilla 2×2 de la ventana, con bordes muy difuminados. */
function makeWindowPatchTexture(theme: LightTheme): THREE.CanvasTexture {
  const rgb = theme === 'tarde' ? '255,205,145' : theme === 'noche' ? '165,198,255' : '255,238,196';
  const peak = theme === 'tarde' ? 0.42 : theme === 'noche' ? 0.11 : 0.34;
  const rgba = (a: number) => `rgba(${rgb},${a})`;
  return makeAlphaTexture(512, 512, (ctx) => {
    const halo = ctx.createRadialGradient(256, 256, 24, 256, 256, 250);
    halo.addColorStop(0, rgba(peak * 0.4));
    halo.addColorStop(0.62, rgba(peak * 0.18));
    halo.addColorStop(1, rgba(0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 512);

    const pane = (cx: number, cy: number, radius: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.86);
      const g = ctx.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius);
      g.addColorStop(0, rgba(peak));
      g.addColorStop(0.52, rgba(peak * 0.78));
      g.addColorStop(1, rgba(0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (const [col, row] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      pane(160 + col * 192, 158 + row * 196, 104);
    }
  });
}

function FloatingMotes({ theme }: { theme: LightTheme }) {
  const group = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const data = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        x: -2.12 + ((i * 7) % 11) * 0.11,
        y: 0.32 + ((i * 5) % 9) * 0.12,
        z: 0.6 + ((i * 3) % 10) * 0.14,
        phase: i * 0.73,
        speed: 0.24 + (i % 4) * 0.05,
      })),
    [],
  );
  const geometry = useMemo(() => new THREE.SphereGeometry(0.009, 6, 6), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: theme === 'noche' ? '#CDDFFF' : '#FFF2CC',
        transparent: true,
        opacity: theme === 'noche' ? 0.08 : 0.38,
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

  const aoTextures = useMemo(makeAmbientOcclusionTextures, []);
  const windowPatch = useMemo(() => makeWindowPatchTexture(theme), [theme]);

  useEffect(
    () => () => {
      floorTexture.dispose();
      backTexture.dispose();
      leftTexture.dispose();
      gridLines.dispose();
      aoTextures.corner.dispose();
      aoTextures.base.dispose();
      aoTextures.floorEdge.dispose();
    },
    [floorTexture, backTexture, leftTexture, gridLines, aoTextures],
  );

  useEffect(() => () => windowPatch.dispose(), [windowPatch]);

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
      <RoundedBox args={[ROOM + 0.06, 0.19, ROOM + 0.06]} radius={0.055} smoothness={4} position={[0, -0.105, 0]} raycast={noRaycast}>
        <meshStandardMaterial color="#B98A6C" roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[ROOM - 0.1, 0.06, ROOM - 0.1]} radius={0.03} smoothness={4} position={[0, -0.23, 0]} raycast={noRaycast}>
        <meshStandardMaterial color="#93654C" roughness={0.94} />
      </RoundedBox>
      {/* Una sola superficie texturizada en Y=0. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
       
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
       
       
        onUpdate={fixWallUVs}
      >
        <meshStandardMaterial map={backTexture} color="#FFFFFF" roughness={0.96} />
      </RoundedBox>
      <RoundedBox
        args={[WALL_T, WALL_H, ROOM + WALL_T]}
        radius={0.035}
        smoothness={4}
        position={[-HALF - WALL_T / 2, WALL_H / 2, -0.11]}
       
       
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
      <RoundedBox args={[ROOM + WALL_T + 0.04, 0.05, WALL_T + 0.04]} radius={0.024} position={[-0.11, WALL_H + 0.02, -HALF - WALL_T / 2]}>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, 0.05, ROOM + WALL_T + 0.04]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H + 0.02, -0.11]}>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, WALL_H + 0.04, 0.05]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H / 2, HALF + 0.01]}>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[0.05, WALL_H + 0.04, WALL_T + 0.04]} radius={0.024} position={[HALF + 0.01, WALL_H / 2, -HALF - WALL_T / 2]}>
        <meshStandardMaterial color="#EAE1D8" roughness={0.88} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.15, 0.055]} radius={0.02} position={[0, 0.075, -HALF + 0.027]}>
        <meshStandardMaterial color="#E5DACD" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.022, 0.075]} radius={0.01} position={[0, 0.16, -HALF + 0.035]}>
        <meshStandardMaterial color="#DED1C4" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.055, 0.15, ROOM]} radius={0.02} position={[-HALF + 0.027, 0.075, 0]}>
        <meshStandardMaterial color="#E5DACD" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.075, 0.022, ROOM]} radius={0.01} position={[-HALF + 0.035, 0.16, 0]}>
        <meshStandardMaterial color="#DED1C4" roughness={0.85} />
      </RoundedBox>

      {/* AO pintada en esquina vertical, zócalos y encuentro piso/pared (alpha suave, sin sombras duras). */}
      <mesh position={[-HALF + 0.34, WALL_H / 2, -HALF + 0.004]} raycast={noRaycast}>
        <planeGeometry args={[0.68, WALL_H - 0.2]} />
        <meshBasicMaterial map={aoTextures.corner} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-HALF + 0.004, WALL_H / 2, -HALF + 0.34]} rotation={[0, Math.PI / 2, Math.PI]} raycast={noRaycast}>
        <planeGeometry args={[0.68, WALL_H - 0.2]} />
        <meshBasicMaterial map={aoTextures.corner} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.41, -HALF + 0.005]} raycast={noRaycast}>
        <planeGeometry args={[ROOM - 0.06, 0.48]} />
        <meshBasicMaterial map={aoTextures.base} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-HALF + 0.005, 0.41, 0]} rotation={[0, Math.PI / 2, 0]} raycast={noRaycast}>
        <planeGeometry args={[ROOM - 0.06, 0.48]} />
        <meshBasicMaterial map={aoTextures.base} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0025, -HALF + 0.3]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[ROOM - 0.06, 0.6]} />
        <meshBasicMaterial map={aoTextures.floorEdge} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-HALF + 0.3, 0.0025, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} raycast={noRaycast}>
        <planeGeometry args={[ROOM - 0.06, 0.6]} />
        <meshBasicMaterial map={aoTextures.floorEdge} transparent depthWrite={false} />
      </mesh>

      {/* Parche de sol de la ventana (grilla 2×2 difuminada) sobre la madera; halo lunar en Noche. */}
      <mesh position={[-1.55, 0.005, 1.25]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[1.55, 1.85]} />
        <meshBasicMaterial map={windowPatch} transparent depthWrite={false} toneMapped={false} />
      </mesh>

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
