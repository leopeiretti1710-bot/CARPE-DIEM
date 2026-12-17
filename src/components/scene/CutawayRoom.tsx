import { useCallback, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useRoomStore } from '../../store/useRoomStore';

const ROOM = 5;
const HALF = ROOM / 2; // 2.5
const WALL_H = 3;
const WALL_T = 0.22;

export function CutawayRoom() {
  const mode = useRoomStore((s) => s.mode);
  const ghost = useRoomStore((s) => s.ghost);
  const movingItemId = useRoomStore((s) => s.movingItemId);
  const activeCatalogId = useRoomStore((s) => s.activeCatalogId);
  const updateGhostFromPoint = useRoomStore((s) => s.updateGhostFromPoint);
  const confirmPlacement = useRoomStore((s) => s.confirmPlacement);
  const selectItem = useRoomStore((s) => s.selectItem);

  const floorMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D5AE94',
        roughness: 0.9,
        metalness: 0.02,
      }),
    [],
  );
  const sideMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#B68B70',
        roughness: 0.95,
        metalness: 0.02,
      }),
    [],
  );
  const backWallMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#F4E1F5',
        roughness: 0.95,
        metalness: 0.01,
      }),
    [],
  );
  const leftWallMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#E3C5E8',
        roughness: 0.95,
        metalness: 0.01,
      }),
    [],
  );
  const trimMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FBF4FC',
        roughness: 0.7,
        metalness: 0.02,
      }),
    [],
  );
  const baseboardMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.6,
        metalness: 0.02,
      }),
    [],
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
      // Si hay ghost activo, intentamos colocar
      if (ghost && (activeCatalogId || movingItemId)) {
        updateGhostFromPoint(e.point.x, e.point.z);
        confirmPlacement();
        return;
      }
      // Click en piso vacío deselecciona
      selectItem(null);
    },
    [mode, ghost, activeCatalogId, movingItemId, updateGhostFromPoint, confirmPlacement, selectItem],
  );

  // Grilla en modo editar
  const gridLines = useMemo(() => {
    const points: number[] = [];
    // Líneas paralelas a Z (verticales en vista superior) y a X
    for (let i = 0; i <= 10; i++) {
      const p = -HALF + i * 0.5;
      // línea a lo largo de Z
      points.push(p, 0.002, -HALF, p, 0.002, HALF);
      // línea a lo largo de X
      points.push(-HALF, 0.002, p, HALF, 0.002, p);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  }, []);

  return (
    <group>
      {/* Losa de piso: grosor 0.24, cara superior en Y=0 => centro en Y=-0.12 */}
      <mesh
        position={[0, -0.12, 0]}
        receiveShadow
        material={floorMaterial}
        onPointerMove={handleFloorPointerMove}
        onClick={handleFloorClick}
      >
        <boxGeometry args={[ROOM, 0.24, ROOM]} />
      </mesh>
      {/* Borde lateral de la losa (ligeramente más oscuro) - se simula con 4 tiras finas */}
      {/* Frente (+Z) */}
      <mesh position={[0, -0.12, HALF + 0.001]} receiveShadow material={sideMaterial}>
        <boxGeometry args={[ROOM + 0.002, 0.24, 0.002]} />
      </mesh>
      {/* Derecha (+X) */}
      <mesh position={[HALF + 0.001, -0.12, 0]} receiveShadow material={sideMaterial}>
        <boxGeometry args={[0.002, 0.24, ROOM + 0.002]} />
      </mesh>

      {/* Pared trasera: ancho 5 (X), alto 3 (Y), grosor 0.22 hacia -Z.
          Cara interior en Z = -2.5 => centro Z = -2.5 - 0.11 = -2.61
          Centro Y = 1.5. X cubre de -2.72 a +2.5 para cerrar esquina con pared izquierda */}
      <mesh position={[-0.11, WALL_H / 2, -HALF - WALL_T / 2]} castShadow receiveShadow material={backWallMaterial}>
        <boxGeometry args={[ROOM + WALL_T, WALL_H, WALL_T]} />
      </mesh>

      {/* Pared izquierda: largo 5 (Z), alto 3 (Y), grosor 0.22 hacia -X.
          Cara interior en X = -2.5 => centro X = -2.5 - 0.11 = -2.61
          Centro Y = 1.5. Z cubre de -2.72 a +2.5 */}
      <mesh position={[-HALF - WALL_T / 2, WALL_H / 2, -0.11]} castShadow receiveShadow material={leftWallMaterial}>
        <boxGeometry args={[WALL_T, WALL_H, ROOM + WALL_T]} />
      </mesh>

      {/* Borde superior del corte de paredes (tira clara) */}
      {/* Borde superior pared trasera */}
      <mesh position={[-0.11, WALL_H + 0.015, -HALF - WALL_T / 2]} castShadow receiveShadow material={trimMaterial}>
        <boxGeometry args={[ROOM + WALL_T + 0.02, 0.03, WALL_T + 0.02]} />
      </mesh>
      {/* Borde superior pared izquierda */}
      <mesh position={[-HALF - WALL_T / 2, WALL_H + 0.015, -0.11]} castShadow receiveShadow material={trimMaterial}>
        <boxGeometry args={[WALL_T + 0.02, 0.03, ROOM + WALL_T + 0.02]} />
      </mesh>
      {/* Borde frontal visible de la pared izquierda (corte) */}
      <mesh position={[-HALF - WALL_T / 2, WALL_H / 2, HALF + 0.005]} castShadow receiveShadow material={trimMaterial}>
        <boxGeometry args={[WALL_T + 0.02, WALL_H + 0.03, 0.03]} />
      </mesh>
      {/* Borde derecho visible de la pared trasera (corte) */}
      <mesh position={[HALF + 0.005, WALL_H / 2, -HALF - WALL_T / 2]} castShadow receiveShadow material={trimMaterial}>
        <boxGeometry args={[0.03, WALL_H + 0.03, WALL_T + 0.02]} />
      </mesh>

      {/* Zócalos interiores: altura 0.14, profundidad 0.04 */}
      {/* Zócalo pared trasera (corre a lo largo de X, pegado a cara interior Z = -2.5) */}
      <mesh position={[0, 0.07, -HALF + 0.02]} receiveShadow material={baseboardMaterial}>
        <boxGeometry args={[ROOM, 0.14, 0.04]} />
      </mesh>
      {/* Zócalo pared izquierda (corre a lo largo de Z, pegado a cara interior X = -2.5) */}
      <mesh position={[-HALF + 0.02, 0.07, 0]} receiveShadow material={baseboardMaterial}>
        <boxGeometry args={[0.04, 0.14, ROOM]} />
      </mesh>

      {/* Grilla 10x10 visible solo en modo editar */}
      {mode === 'editar' && (
        <lineSegments geometry={gridLines}>
          <lineBasicMaterial color="#8A6F5C" transparent opacity={0.25} />
        </lineSegments>
      )}

      {/* Plano invisible para capturar pointer move/click cuando hay ghost activo (evita perder tracking sobre muebles) */}
      {mode === 'editar' && (activeCatalogId || movingItemId) && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.015, 0]}
          onPointerMove={handleFloorPointerMove}
          onClick={handleFloorClick}
        >
          <planeGeometry args={[ROOM, ROOM]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
