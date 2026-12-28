import { Component, Suspense, useEffect, useMemo, type ReactNode } from 'react';
import { RoundedBox, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { CatalogItem } from '../../data/catalog';
import { useRoomStore } from '../../store/useRoomStore';

type Props = {
  item: CatalogItem;
  colorVariant?: string;
  ghost?: boolean;
  valid?: boolean;
};

class ModelErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function getTint(item: CatalogItem, colorVariant?: string): string | null {
  const v = item.colorVariants?.find((c) => c.id === (colorVariant ?? item.defaultColor));
  return v?.tint ?? null;
}

function normalizeScene(scene: THREE.Object3D, item: CatalogItem) {
  const root = scene.clone(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  if (size.x === 0 || size.y === 0 || size.z === 0) return root;

  const targetW = item.ancho * 0.5;
  const targetD = item.profundidad * 0.5;
  // Escala por footprint para la mayor?a; l?mparas/plantas altas usan altura objetivo realista.
  let scale = Math.min(targetW / size.x, targetD / size.z);
  if (item.capa === 'wall') {
    scale = Math.min(targetW / size.x, targetD / size.z, 0.9 / size.y);
  } else if (item.capa === 'surface') {
    scale = Math.min(targetW / size.x, targetD / size.z, 0.38 / size.y);
  } else if (item.capa === 'rug') {
    scale = Math.min(targetW / size.x, targetD / size.z, 0.035 / size.y);
  } else if (item.id === 'lampRoundFloor' || item.id === 'lampSquareFloor') {
    scale = Math.min(targetW / size.x, targetD / size.z, 1.45 / size.y);
  } else if (item.id === 'pottedPlant') {
    scale = Math.min(targetW / size.x, targetD / size.z, 0.95 / size.y);
  } else if (item.id === 'coatRackStanding') {
    scale = Math.min(targetW / size.x, targetD / size.z, 1.6 / size.y);
  } else if (item.id.startsWith('chair') || item.id.startsWith('loungeChair')) {
    scale = Math.min(targetW / size.x, targetD / size.z, 0.92 / size.y);
  } else {
    // muebles generales: limitar por altura razonable seg?n footprint
    const targetH = Math.max(0.45, Math.min(2.2, item.ancho * 0.45 + 0.35));
    scale = Math.min(scale, targetH / size.y);
  }
  root.scale.setScalar(scale);
  const box2 = new THREE.Box3().setFromObject(root);
  const center2 = new THREE.Vector3();
  const min2 = box2.min.clone();
  box2.getCenter(center2);
  root.position.x += -center2.x;
  root.position.z += -center2.z;
  root.position.y += -min2.y * scale - (box2.min.y - min2.y * scale);
  // simpler: recompute
  const box3 = new THREE.Box3().setFromObject(root);
  root.position.y += -box3.min.y;
  return root;
}

function tintMaterial(mat: THREE.Material, tint: string): THREE.Material {
  const m = mat.clone() as THREE.MeshStandardMaterial;
  if ('color' in m && m.color) {
    const base = m.color.clone();
    m.color = base.lerp(new THREE.Color(tint), 0.45);
  }
  return m;
}

function prepareObject(root: THREE.Object3D, tint: string | null, ghost: boolean, valid: boolean) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = !ghost;
    mesh.receiveShadow = true;
    const apply = (mat: THREE.Material) => {
      const m = tint ? tintMaterial(mat, tint) : mat.clone();
      const ms = m as THREE.MeshStandardMaterial;
      if (ghost) {
        ms.transparent = true;
        ms.opacity = 0.58;
        ms.color = new THREE.Color(valid ? '#7BE7A1' : '#F07A7A');
        ms.depthWrite = false;
      }
      return m;
    };
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(apply);
    else if (mesh.material) mesh.material = apply(mesh.material);
  });
}

function KenneyModel({ item, colorVariant, ghost, valid }: Props) {
  const { scene } = useGLTF(item.modelPath!);
  const tint = getTint(item, colorVariant);
  const prepared = useMemo(() => {
    const root = normalizeScene(scene, item);
    prepareObject(root, tint, !!ghost, valid ?? true);
    return root;
  }, [scene, item, tint, ghost, valid]);

  useEffect(() => {
    return () => {
      prepared.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      });
    };
  }, [prepared]);

  return <primitive object={prepared} />;
}

function FallbackBox({ item, ghost, valid }: Props) {
  const w = item.ancho * 0.5 * 0.9;
  const d = item.profundidad * 0.5 * 0.9;
  const h = item.capa === 'rug' ? 0.03 : item.capa === 'surface' ? 0.25 : item.capa === 'wall' ? 0.8 : 0.7;
  const y = item.capa === 'rug' ? 0.016 : h / 2;
  const color = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#D9C8B8';
  return (
    <RoundedBox args={[w, h, d]} radius={0.06} smoothness={4} position={[0, y, 0]} castShadow={!ghost} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.85} transparent={!!ghost} opacity={ghost ? 0.6 : 1} />
    </RoundedBox>
  );
}

function LampGlow({ item, ghost }: { item: CatalogItem; ghost?: boolean }) {
  const theme = useRoomStore((s) => s.lightTheme);
  if (ghost) return null;
  if (!/lamp/i.test(item.id)) return null;
  const on = theme === 'noche';
  const y = item.capa === 'wall' ? 0 : item.capa === 'surface' ? 0.35 : 1.1;
  return <pointLight position={[0, y, item.capa === 'wall' ? 0.2 : 0]} color="#FFD7A0" intensity={on ? 0.9 : 0.0} distance={2.8} decay={2} />;
}

export function ModelAssetWrapper(props: Props) {
  const { item } = props;
  if (!item.modelPath) return <FallbackBox {...props} />;
  return (
    <ModelErrorBoundary fallback={<FallbackBox {...props} />}>
      <Suspense fallback={<FallbackBox {...props} />}>
        <KenneyModel {...props} />
        <LampGlow item={item} ghost={props.ghost} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

// Preload helper for common models
export function preloadModel(path: string) {
  useGLTF.preload(path);
}
