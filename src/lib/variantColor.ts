import * as THREE from 'three';

/** Tintas del catálogo, compartidas por tienda y modelos 3D propios. */
const VARIANT_TINTS: Record<string, string> = {
  crema: '#F2E4CF',
  terracota: '#D8A08A',
  salvia: '#BFD2B5',
  lino: '#EFE4D4',
  musgo: '#AFC39F',
  arcilla: '#D9A992',
  arena: '#EBDCC8',
  rosa: '#E8CFCB',
};

/**
 * Devuelve un color nuevo derivado de `base`; nunca muta materiales compartidos.
 * El resultado se usa como prop `color` de un material propio de cada modelo.
 */
export function tintColor(base: string, variant?: string | null, strength = 0.52): string {
  const tint = variant && variant !== 'natural' ? VARIANT_TINTS[variant] : undefined;
  if (!tint) return base;
  return `#${new THREE.Color(base).lerp(new THREE.Color(tint), strength).getHexString()}`;
}
