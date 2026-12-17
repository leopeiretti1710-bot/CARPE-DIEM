import { useMemo } from 'react';
import * as THREE from 'three';

type Props = {
  color?: string;
  ghost?: boolean;
  valid?: boolean;
};

/**
 * Silla de escritorio procedural.
 * Footprint lógico: 1x1 celda = 0.5 x 0.5 unidades.
 * Origen local en el centro del footprint, apoyado en Y=0.
 */
export function ChairModel({ color = '#B8B3BC', ghost = false, valid = true }: Props) {
  const ghostColor = valid ? '#7BE7A1' : '#F07A7A';
  const materials = useMemo(() => {
    const base = ghost ? ghostColor : color;
    const dark = ghost ? ghostColor : '#8E8894';
    const metal = ghost ? ghostColor : '#CFC9D2';
    const mk = (c: string) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.6,
        metalness: 0.08,
        transparent: ghost,
        opacity: ghost ? 0.55 : 1,
      });
    return {
      seat: mk(base),
      back: mk(base),
      dark: mk(dark),
      metal: mk(metal),
    };
  }, [color, ghost, ghostColor]);

  return (
    <group>
      {/* Base estrella */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow material={materials.metal}>
        <cylinderGeometry args={[0.18, 0.2, 0.04, 16]} />
      </mesh>
      {/* Rueditas */}
      {[0, 72, 144, 216, 288].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return (
          <mesh key={deg} position={[Math.cos(a) * 0.17, 0.025, Math.sin(a) * 0.17]} castShadow material={materials.dark}>
            <sphereGeometry args={[0.025, 10, 10]} />
          </mesh>
        );
      })}
      {/* Pistón */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow material={materials.metal}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 12]} />
      </mesh>
      {/* Asiento */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow material={materials.seat}>
        <boxGeometry args={[0.38, 0.07, 0.38]} />
      </mesh>
      {/* Respaldo */}
      <mesh position={[0, 0.64, -0.16]} castShadow receiveShadow material={materials.back}>
        <boxGeometry args={[0.34, 0.46, 0.06]} />
      </mesh>
      {/* Soporte respaldo */}
      <mesh position={[0, 0.44, -0.13]} castShadow receiveShadow material={materials.dark}>
        <boxGeometry args={[0.08, 0.16, 0.05]} />
      </mesh>
    </group>
  );
}
