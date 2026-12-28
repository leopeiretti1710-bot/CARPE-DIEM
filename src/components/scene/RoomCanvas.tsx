import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore } from '../../store/useRoomStore';
import { CATALOG_BY_ID } from '../../data/catalog';
import { getPlacementWorldPosition } from '../../utils/grid';
import { CutawayRoom } from './CutawayRoom';
import { FurnitureItem } from './FurnitureItem';
import { PlacementGhost } from './PlacementGhost';

type Props = {
  onOpenLibrary?: () => void;
  onOpenCalendar?: () => void;
};

const BG_BY_THEME = {
  dia: { center: '#F3FAF8', mid: '#DCEDEA', edge: '#BFD6D1' },      // teal suave
  tarde: { center: '#FFF3E8', mid: '#F7DDCA', edge: '#EBC9B2' },    // durazno suave
  noche: { center: '#2C3B63', mid: '#1E2948', edge: '#131A2E' },     // índigo lunar con degradado visible
} as const;

function SceneBackground() {
  const theme = useRoomStore((s) => s.lightTheme);
  const { scene } = useThree();
  const texture = useMemo(() => {
    const colors = BG_BY_THEME[theme];
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(256, 196, 24, 256, 256, 380);
      gradient.addColorStop(0, colors.center);
      gradient.addColorStop(0.54, colors.mid);
      gradient.addColorStop(1, colors.edge);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.needsUpdate = true;
    return result;
  }, [theme]);

  useEffect(() => {
    scene.background = texture;
    return () => {
      if (scene.background === texture) scene.background = null;
      texture.dispose();
    };
  }, [scene, texture]);
  return null;
}

function Lights() {
  const theme = useRoomStore((s) => s.lightTheme);
  // Luz difusa y pareja: sin sombras proyectadas ni reflejos duros sobre paredes, piso o papel.
  const config = (() => {
    switch (theme) {
      case 'tarde':
        return { ambient: 0.82, hemiSky: '#FFF2E4', hemiGround: '#D6B0A2', hemi: 0.62, dirColor: '#FFD6A8', dirIntensity: 0.38, dirPos: [-4, 5, 3] as [number, number, number] };
      case 'noche':
        return { ambient: 0.68, hemiSky: '#C4D6FA', hemiGround: '#8778A8', hemi: 0.6, dirColor: '#C6D6FA', dirIntensity: 0.18, dirPos: [-3, 6, 4] as [number, number, number] };
      case 'dia':
      default:
        return { ambient: 0.86, hemiSky: '#FFF9FC', hemiGround: '#D4BCD2', hemi: 0.66, dirColor: '#FFF6E8', dirIntensity: 0.36, dirPos: [-3, 6, 4] as [number, number, number] };
    }
  })();

  return (
    <>
      <ambientLight intensity={config.ambient} />
      <hemisphereLight args={[config.hemiSky, config.hemiGround, config.hemi]} />
      <directionalLight position={config.dirPos} intensity={config.dirIntensity} color={config.dirColor} />
      {theme === 'noche' && (
        <directionalLight position={[4, 3.2, 5]} intensity={0.26} color="#FFD8B4" />
      )}
    </>
  );
}

function RoomContent({ onOpenLibrary, onOpenCalendar }: Props) {
  const items = useRoomStore((s) => s.items);
  const mode = useRoomStore((s) => s.mode);
  return (
    <group>
      <CutawayRoom />
      {items.map((item) => (
        <FurnitureItem key={item.id} item={item} onOpenLibrary={onOpenLibrary} onOpenCalendar={onOpenCalendar} />
      ))}
      {mode === 'editar' && <PlacementGhost />}
    </group>
  );
}

// Encuadre calculado con el tamaño real del cuarto (5.0 x 3.0 x 5.0), FOV y aspect.
// En móvil portrait el diorama ocupa los 2/3 superiores; el tercio inferior queda libre para Mp3ClickWheel.
function computeRoomCamera(aspect: number, mobilePortrait: boolean, fovDeg: number) {
  const fov = THREE.MathUtils.degToRad(fovDeg);
  const tanV = Math.tan(fov / 2);
  const tanH = tanV * Math.max(0.2, aspect);
  // En PC bajamos la elevación a ~26° para lucir de frente ventana, calendario y libros.
  const dir = new THREE.Vector3(1, mobilePortrait ? 0.76 : 0.68, 1).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();
  const anchor = new THREE.Vector3(0, 1.4, 0);

  const project = (xs: number[], ys: number[], zs: number[]) => {
    let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity, maxD = 0;
    const corners: THREE.Vector3[] = [];
    for (const x of xs) for (const y of ys) for (const z of zs) {
      const rel = new THREE.Vector3(x, y, z).sub(anchor);
      corners.push(rel);
      minR = Math.min(minR, rel.dot(right));
      maxR = Math.max(maxR, rel.dot(right));
      minU = Math.min(minU, rel.dot(up));
      maxU = Math.max(maxU, rel.dot(up));
      maxD = Math.max(maxD, rel.dot(dir));
    }
    return { corners, minR, maxR, minU, maxU, maxD };
  };

  if (mobilePortrait) {
    // En móvil conservamos el encuadre probado: ventana izq. y biblioteca der. enteras sobre el Mp3ClickWheel.
    const c = project([-2.5, 2.5], [0, 3], [-2.5, 2.5]);
    const { maxD } = c;
    const width = c.maxR - c.minR;
    const height = c.maxU - c.minU;
    const usableV = tanV * 0.66;
    const dist = Math.max((height / 2) / usableV, (width / 2) / tanH) + maxD * 0.7;
    const verticalShift = dist * usableV * 0.333;
    const target = anchor.clone()
      .addScaledVector(right, (c.minR + c.maxR) / 2)
      .addScaledVector(up, (c.minU + c.maxU) / 2 - verticalShift);
    return { pos: target.clone().addScaledVector(dir, dist), target };
  }

  // PC: ajuste perspectivo exacto con los extremos reales (losa + cornisa): el diorama ocupa ~82% del alto, centrado.
  const { corners } = project([-2.62, 2.62], [-0.26, 3.05], [-2.62, 2.62]);
  const fillV = 0.82;
  const fillH = 0.86;
  let tu = 0;
  let tr = 0;
  let dist = 12;
  for (let i = 0; i < 4; i++) {
    let need = 0;
    for (const c of corners) {
      const d = c.dot(dir);
      need = Math.max(need, d + Math.max(
        Math.abs(c.dot(up) - tu) / (tanV * fillV),
        Math.abs(c.dot(right) - tr) / (tanH * fillH),
      ));
    }
    dist = need;
    let hi = -Infinity, lo = Infinity, ri = -Infinity, le = Infinity;
    for (const c of corners) {
      const depth = Math.max(0.5, dist - c.dot(dir));
      const sy = (c.dot(up) - tu) / (tanV * depth);
      const sx = (c.dot(right) - tr) / (tanH * depth);
      hi = Math.max(hi, sy); lo = Math.min(lo, sy);
      ri = Math.max(ri, sx); le = Math.min(le, sx);
    }
    tu += ((hi + lo) / 2) * tanV * dist;
    tr += ((ri + le) / 2) * tanH * dist;
  }
  const target = anchor.clone().addScaledVector(right, tr).addScaledVector(up, tu);
  return { pos: target.clone().addScaledVector(dir, dist), target };
}

function CameraRig() {
  const { camera, size } = useThree();
  const controls = useRef<any>(null);
  const focusMode = useRoomStore((s) => s.focusMode);
  const items = useRoomStore((s) => s.items);
  const [bookDragging, setBookDragging] = useState(false);

  useEffect(() => {
    const on = (e: Event) => setBookDragging(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('book-dragging', on as EventListener);
    return () => window.removeEventListener('book-dragging', on as EventListener);
  }, []);

  const aspect = size.width / Math.max(1, size.height);
  const mobilePortrait = size.width < 768 || aspect < 0.82;
  const fov = mobilePortrait ? 36 : 28;
  const defaultCamera = useMemo(() => computeRoomCamera(aspect, mobilePortrait, fov), [aspect, mobilePortrait, fov]);

  useEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = fov;
    perspective.near = 0.1;
    perspective.far = 90;
    perspective.updateProjectionMatrix();
  }, [camera, fov]);

  useFrame((_, delta) => {
    let desiredTarget = defaultCamera.target;
    let desiredPos = defaultCamera.pos;

    if (focusMode === 'biblioteca' || focusMode === 'libro') {
      const lib = items.find((i) => i.type === 'biblioteca');
      if (lib) {
        const p = getPlacementWorldPosition(lib, CATALOG_BY_ID.biblioteca);
        // encuadre completo: cornisa + patas + ancho total
        const target = new THREE.Vector3(p[0], 1.0, p[2] + 0.2);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const h = 2.05;
        const w = 2.25;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        // En PC desplazamos el encuadre hacia la izquierda/arriba para dejar libre el dock derecho.
        const dist = Math.max(distH, distW) * (mobilePortrait ? 1.26 : 1.34);
        const shiftX = mobilePortrait ? 0 : 0.52;
        const liftY = mobilePortrait ? 0.16 : 0.06;
        desiredTarget = new THREE.Vector3(p[0] + shiftX, target.y - liftY, target.z);
        desiredPos = new THREE.Vector3(p[0] + shiftX, 1.05 - liftY, p[2] + dist);
      }
    } else if (focusMode === 'calendario') {
      const cal = items.find((i) => i.type === 'calendario');
      if (cal) {
        const p = getPlacementWorldPosition(cal, CATALOG_BY_ID.calendario);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const dayView = useRoomStore.getState().calendarView === 'day';
        // Más aire para que no se corte el espiral/cordón superior ni el borde inferior.
        const h = dayView ? 1.75 : 2.35;
        const w = dayView ? 1.35 : 1.75;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * (mobilePortrait ? (dayView ? 1.1 : 1.36) : (dayView ? 1.14 : 1.42));
        const shift = mobilePortrait ? 0 : 0.46;
        const liftY = mobilePortrait ? 0.16 : 0.06;
        const yTarget = (dayView ? 1.05 : 1.08) - liftY;
        const yPos = (dayView ? 1.08 : 1.16) - liftY;
        if (cal.rotation === 270 || cal.rotation === 90) {
          desiredTarget = new THREE.Vector3(p[0] + 0.05, p[1] + yTarget, p[2] - shift);
          desiredPos = new THREE.Vector3(p[0] + dist, p[1] + yPos, p[2] - shift);
        } else {
          desiredTarget = new THREE.Vector3(p[0] + shift, p[1] + yTarget, p[2] + 0.05);
          desiredPos = new THREE.Vector3(p[0] + shift, p[1] + yPos, p[2] + dist);
        }
      }
    }

    const k = 1 - Math.exp(-delta * 3.5);
    camera.position.lerp(desiredPos, k);
    if (controls.current?.target) {
      controls.current.target.lerp(desiredTarget, k);
      controls.current.update();
    } else {
      camera.lookAt(desiredTarget);
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      target={[-0.15, 1.0, -0.15]}
      minDistance={4}
      maxDistance={40}
      minPolarAngle={0.45}
      maxPolarAngle={1.35}
      minAzimuthAngle={0.1}
      maxAzimuthAngle={1.45}
      enablePan={false}
      enabled={focusMode === 'none' && !bookDragging}
    />
  );
}

export function RoomCanvas({ onOpenLibrary, onOpenCalendar }: Props) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 28, position: [7.6, 5.8, 7.6], near: 0.1, far: 90 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <SceneBackground />
      <Lights />
      <Suspense fallback={null}>
        <RoomContent onOpenLibrary={onOpenLibrary} onOpenCalendar={onOpenCalendar} />
      </Suspense>
      <CameraRig />
    </Canvas>
  );
}
