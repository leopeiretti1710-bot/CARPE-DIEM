import { useMemo } from 'react';
import * as THREE from 'three';

type Props = {
  color?: string;
  accent?: string;
  ghost?: boolean;
  valid?: boolean;
};

/**
 * Escritorio moderno procedural.
 * Footprint lógico: 3 (ancho X) x 2 (profundidad Z) celdas = 1.5 x 1.0 unidades.
 * Origen local en el centro del footprint, apoyado en Y=0.
 */
export function DeskModel({ color = '#D8AE7E', accent = '#C8925E', ghost = false, valid = true }: Props) {
  const ghostColor = valid ? '#7BE7A1' : '#F07A7A';

  const materials = useMemo(() => {
    const baseColor = ghost ? ghostColor : color;
    const legColor = ghost ? ghostColor : '#DCC7B0';
    const accentColor = ghost ? ghostColor : accent;
    const mk = (c: string, opts?: { transparent?: boolean; opacity?: number }) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.65,
        metalness: 0.05,
        transparent: opts?.transparent ?? ghost,
        opacity: opts?.opacity ?? (ghost ? 0.55 : 1),
      });
    return {
      top: mk(baseColor),
      leg: mk(legColor),
      accent: mk(accentColor),
      drawer: mk(ghost ? ghostColor : '#E7C89F', { transparent: ghost, opacity: ghost ? 0.55 : 1 }),
    };
  }, [color, accent, ghost, ghostColor]);

  const topW = 1.44;
  const topD = 0.94;
  const topH = 0.08;
  const topY = 0.72;
  const legH = 0.68;
  const legR = 0.045;

  const legPositions: [number, number, number][] = [
    [-topW / 2 + 0.12, legH / 2, -topD / 2 + 0.12],
    [topW / 2 - 0.12, legH / 2, -topD / 2 + 0.12],
    [-topW / 2 + 0.12, legH / 2, topD / 2 - 0.12],
    [topW / 2 - 0.12, legH / 2, topD / 2 - 0.12],
  ];

  return (
    <group>
      {/* Tapa */}
      <mesh position={[0, topY + topH / 2, 0]} castShadow receiveShadow material={materials.top}>
        <boxGeometry args={[topW, topH, topD]} />
      </mesh>
      {/* Borde suave inferior de la tapa */}
      <mesh position={[0, topY - 0.015, 0]} castShadow receiveShadow material={materials.accent}>
        <boxGeometry args={[topW - 0.04, 0.03, topD - 0.04]} />
      </mesh>

      {/* Patas redondeadas */}
      {legPositions.map((pos, i) => (
        <mesh key={i} position={pos} castShadow receiveShadow material={materials.leg}>
          <cylinderGeometry args={[legR, legR * 0.85, legH, 16]} />
        </mesh>
      ))}

      {/* Travesaño trasero */}
      <mesh position={[0, 0.38, -topD / 2 + 0.14]} castShadow receiveShadow material={materials.accent}>
        <boxGeometry args={[topW - 0.3, 0.05, 0.04]} />
      </mesh>

      {/* Cajonera lateral derecha */}
      <mesh position={[topW / 2 - 0.3, 0.36, 0.05]} castShadow receiveShadow material={materials.drawer}>
        <boxGeometry args={[0.42, 0.52, 0.6]} />
      </mesh>
      {/* Tiradores */}
      <mesh position={[topW / 2 - 0.3, 0.46, 0.36]} castShadow receiveShadow material={materials.accent}>
        <boxGeometry args={[0.14, 0.025, 0.02]} />
      </mesh>
      <mesh position={[topW / 2 - 0.3, 0.28, 0.36]} castShadow receiveShadow material={materials.accent}>
        <boxGeometry args={[0.14, 0.025, 0.02]} />
      </mesh>
    </group>
  );
}
