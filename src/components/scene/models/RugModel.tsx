import { useMemo } from 'react';
import * as THREE from 'three';

type Props = {
  color?: string;
  ghost?: boolean;
  valid?: boolean;
};

/**
 * Alfombra rectangular procedural.
 * Footprint lógico: 4 (ancho X) x 3 (profundidad Z) celdas = 2.0 x 1.5 unidades.
 * Se apoya al ras del piso en Y = 0.005 (ligeramente sobre la superficie).
 */
export function RugModel({ color = '#EFE0CF', ghost = false, valid = true }: Props) {
  const ghostColor = valid ? '#7BE7A1' : '#F07A7A';
  const materials = useMemo(() => {
    const base = ghost ? ghostColor : color;
    const border = ghost ? ghostColor : '#E1CCB6';
    const mk = (c: string) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.95,
        metalness: 0.0,
        transparent: ghost,
        opacity: ghost ? 0.45 : 1,
      });
    return { base: mk(base), border: mk(border) };
  }, [color, ghost, ghostColor]);

  return (
    <group position={[0, 0.005, 0]}>
      {/* Cuerpo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={materials.base}>
        <planeGeometry args={[1.92, 1.42]} />
      </mesh>
      {/* Borde sutil */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow material={materials.border}>
        <ringGeometry args={[0.62, 0.7, 4]} />
      </mesh>
      {/* Marco interior decorativo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[1.65, 1.15]} />
        <meshStandardMaterial
          color={ghost ? ghostColor : '#F6EADF'}
          roughness={0.95}
          metalness={0}
          transparent={ghost}
          opacity={ghost ? 0.35 : 1}
        />
      </mesh>
    </group>
  );
}
