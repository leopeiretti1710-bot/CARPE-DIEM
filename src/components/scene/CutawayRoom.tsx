import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';
import { WALL_COLORS } from '../../data/scenery';
import { makeTexture, roundedRect } from '../../lib/canvas';
import { useReducedMotion } from '../../lib/motion';

const ROOM = 5;
const HALF = ROOM / 2; // 2.5
const WALL_H = 3;
const WALL_T = 0.22;

const noRaycast = () => {};

/** Madera miel con tablas, juntas suaves y veta muy tenue. */
function makeFloorTexture(): THREE.CanvasTexture {
  return makeTexture(1024, 1024, (ctx) => {
    const colors = ['#DFB99B', '#D6AC8C', '#E5C3A8', '#DDB292'];
    ctx.fillStyle = '#D6AC8C';
    ctx.fillRect(0, 0, 1024, 1024);
    const rows = 10;
    const rowH = 1024 / rows;
    const plankW = 1024 / 5;
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 === 0 ? 0 : -plankW / 2;
      for (let col = -1; col < 6; col++) {
        const x = col * plankW + offset;
        const y = row * rowH;
        ctx.fillStyle = colors[(row + col + 20) % colors.length];
        roundedRect(ctx, x + 2, y + 2, plankW - 4, rowH - 4, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(126, 88, 66, 0.16)';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let grain = 0; grain < 4; grain++) {
          const gy = y + 18 + grain * 19;
          ctx.strokeStyle = grain % 2 === 0 ? 'rgba(255, 248, 235, 0.22)' : 'rgba(139, 96, 70, 0.10)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 12, gy);
          ctx.bezierCurveTo(x + plankW * 0.35, gy - 4, x + plankW * 0.7, gy + 4, x + plankW - 12, gy);
          ctx.stroke();
        }
      }
    }
  });
}

/** Degradado vertical y sombra de esquina falsa para que la unión no se vea plana. */
function makeWallTexture(base: string): THREE.CanvasTexture {
  return makeTexture(512, 512, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    const vertical = ctx.createLinearGradient(0, 0, 0, 512);
    vertical.addColorStop(0, 'rgba(255,255,255,0.50)');
    vertical.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    vertical.addColorStop(1, 'rgba(96,64,105,0.10)');
    ctx.fillStyle = vertical;
    ctx.fillRect(0, 0, 512, 512);
    const corner = ctx.createLinearGradient(0, 0, 512, 0);
    corner.addColorStop(0, 'rgba(92,60,100,0.12)');
    corner.addColorStop(0.22, 'rgba(92,60,100,0)');
    corner.addColorStop(0.78, 'rgba(92,60,100,0)');
    corner.addColorStop(1, 'rgba(92,60,100,0.08)');
    ctx.fillStyle = corner;
    ctx.fillRect(0, 0, 512, 512);
  });
}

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

function WindowDecor({ theme }: { theme: LightTheme }) {
  const gl = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const glassColor = theme === 'noche' ? '#2C3E66' : theme === 'tarde' ? '#FFD3A8' : '#FFF6E3';

  const curtainGeometries = useMemo(() => {
    const result: THREE.TubeGeometry[] = [];
    for (const side of [-1, 1]) {
      for (const fold of [0, 0.09]) {
        const points = Array.from({ length: 10 }, (_, i) => {
          const t = i / 9;
          return new THREE.Vector3(
            side * (0.62 + fold) + Math.sin(t * Math.PI * 2 + fold * 10) * 0.07 * side,
            0.58 - t * 1.2,
            0.14 + Math.cos(t * Math.PI * 2) * 0.025,
          );
        });
        result.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.065, 8, false));
      }
    }
    return result;
  }, []);

  useEffect(() => () => curtainGeometries.forEach((geometry) => geometry.dispose()), [curtainGeometries]);

  useFrame(({ clock }) => {
    if (!gl.current || reducedMotion) return;
    gl.current.children.forEach((child, i) => {
      if (i >= 4) return; // las primeras mallas son cortinas
      child.rotation.z = Math.sin(clock.getElapsedTime() * 0.55 + i) * 0.018;
    });
  });

  const stars = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ x: -0.5 + (i % 3) * 0.48, y: -0.32 + Math.floor(i / 3) * 0.28 })),
    [],
  );

  return (
    <group position={[-HALF + 0.045, 1.62, 1.25]} rotation={[0, Math.PI / 2, 0]}>
      {/* Marco cálido redondeado */}
      <RoundedBox args={[1.7, 1.42, 0.07]} radius={0.05} smoothness={4} position={[0, 0, 0]} castShadow raycast={noRaycast}>
        <meshStandardMaterial color="#8C583A" roughness={0.72} />
      </RoundedBox>
      <mesh position={[0, 0, 0.043]} raycast={noRaycast}>
        <planeGeometry args={[1.48, 1.2]} />
        <meshBasicMaterial color={glassColor} toneMapped={false} />
      </mesh>
      {theme === 'noche' &&
        stars.map((star, i) => (
          <mesh key={i} position={[star.x, star.y, 0.046]} raycast={noRaycast}>
            <circleGeometry args={[0.016, 8]} />
            <meshBasicMaterial color="#FFF6D8" transparent opacity={0.9} toneMapped={false} />
          </mesh>
        ))}
      {/* Crucetas de madera */}
      <RoundedBox args={[0.055, 1.2, 0.03]} radius={0.018} position={[0, 0, 0.055]} raycast={noRaycast}>
        <meshStandardMaterial color="#8C583A" roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[1.48, 0.05, 0.03]} radius={0.018} position={[0, 0.06, 0.055]} raycast={noRaycast}>
        <meshStandardMaterial color="#8C583A" roughness={0.7} />
      </RoundedBox>
      {/* Alf éizar */}
      <RoundedBox args={[1.92, 0.09, 0.3]} radius={0.035} position={[0, -0.72, 0.09]} castShadow raycast={noRaycast}>
        <meshStandardMaterial color="#F3DEC5" roughness={0.78} />
      </RoundedBox>

      {/* Barral y argollas */}
      <mesh position={[0, 0.74, 0.17]} rotation={[0, 0, Math.PI / 2]} castShadow raycast={noRaycast}>
        <cylinderGeometry args={[0.022, 0.022, 1.94, 12]} />
        <meshStandardMaterial color="#B97D4F" roughness={0.66} />
      </mesh>
      {[-0.68, -0.34, 0.34, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.73, 0.17]} rotation={[0, 0, Math.PI / 2]} raycast={noRaycast}>
          <torusGeometry args={[0.035, 0.01, 8, 16]} />
          <meshStandardMaterial color="#E8C88F" metalness={0.35} roughness={0.45} />
        </mesh>
      ))}

      {/* Cortinas rosa orquídea, abiertas a los lados */}
      <group ref={gl}>
        {curtainGeometries.map((geometry, i) => (
          <mesh key={i} geometry={geometry} castShadow raycast={noRaycast}>
            <meshStandardMaterial color={i % 2 === 0 ? '#DF98D1' : '#EBAEDF'} roughness={0.88} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function CutawayRoom() {
  const mode = useRoomStore((s) => s.mode);
  const theme = useRoomStore((s) => s.lightTheme);
  const ghost = useRoomStore((s) => s.ghost);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const updateGhostFromPoint = useRoomStore((s) => s.updateGhostFromPoint);
  const confirmPlacement = useRoomStore((s) => s.confirmPlacement);
  const selectItem = useRoomStore((s) => s.selectItem);

  const floorTexture = useMemo(() => makeFloorTexture(), []);
  const backTexture = useMemo(() => makeWallTexture(WALL_COLORS.back), []);
  const leftTexture = useMemo(() => makeWallTexture(WALL_COLORS.left), []);

  const gridLines = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const p = -HALF + i * 0.5;
      points.push(p, 0.003, -HALF, p, 0.003, HALF);
      points.push(-HALF, 0.003, p, HALF, 0.003, p);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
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
      {/* Base pastel en dos tonos: primero el canto, luego la tapa de madera (cara superior en Y=0). */}
      <RoundedBox args={[ROOM + 0.06, 0.18, ROOM + 0.06]} radius={0.09} smoothness={4} position={[0, -0.19, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#9F755C" roughness={0.94} />
      </RoundedBox>
      <RoundedBox
        args={[ROOM, 0.12, ROOM]}
        radius={0.045}
        smoothness={4}
        position={[0, -0.06, 0]}
        receiveShadow
        onPointerMove={handleFloorPointerMove}
        onClick={handleFloorClick}
      >
        <meshStandardMaterial map={floorTexture} color="#FFFFFF" roughness={0.88} metalness={0.02} />
      </RoundedBox>

      {/* Paredes en L con textura suave */}
      <RoundedBox
        args={[ROOM + WALL_T, WALL_H, WALL_T]}
        radius={0.035}
        smoothness={4}
        position={[-0.11, WALL_H / 2, -HALF - WALL_T / 2]}
        castShadow
        receiveShadow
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
      >
        <meshStandardMaterial map={leftTexture} color="#FFFFFF" roughness={0.96} />
      </RoundedBox>
      <WindowDecor theme={theme} />

      {/* Moldura superior y zócalos con cornisa */}
      <RoundedBox args={[ROOM + WALL_T + 0.04, 0.05, WALL_T + 0.04]} radius={0.024} position={[-0.11, WALL_H + 0.02, -HALF - WALL_T / 2]} castShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, 0.05, ROOM + WALL_T + 0.04]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H + 0.02, -0.11]} castShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} />
      </RoundedBox>
      <RoundedBox args={[WALL_T + 0.04, WALL_H + 0.04, 0.05]} radius={0.024} position={[-HALF - WALL_T / 2, WALL_H / 2, HALF + 0.01]} castShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} />
      </RoundedBox>
      <RoundedBox args={[0.05, WALL_H + 0.04, WALL_T + 0.04]} radius={0.024} position={[HALF + 0.01, WALL_H / 2, -HALF - WALL_T / 2]} castShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.15, 0.055]} radius={0.02} position={[0, 0.075, -HALF + 0.027]} receiveShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[ROOM, 0.022, 0.075]} radius={0.01} position={[0, 0.16, -HALF + 0.035]} receiveShadow>
        <meshStandardMaterial color="#F7EEF8" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.055, 0.15, ROOM]} radius={0.02} position={[-HALF + 0.027, 0.075, 0]} receiveShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.075, 0.022, ROOM]} radius={0.01} position={[-HALF + 0.035, 0.16, 0]} receiveShadow>
        <meshStandardMaterial color="#F7EEF8" roughness={0.6} />
      </RoundedBox>

      {/* Haz de sol pintado, entrando desde la ventana hacia el piso */}
      {theme !== 'noche' && (
        <mesh position={[-0.95, 0.009, 1.05]} rotation={[-Math.PI / 2, 0, 0.42]} raycast={noRaycast}>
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
          <lineBasicMaterial color="#8A6F5C" transparent opacity={0.22} />
        </lineSegments>
      )}
      {mode === 'editar' && (activeCatalogId || movingItemId) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} onPointerMove={handleFloorPointerMove} onClick={handleFloorClick}>
          <planeGeometry args={[ROOM, ROOM]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
