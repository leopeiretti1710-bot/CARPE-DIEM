import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, getThemeBackground } from '../../store/useRoomStore';
import { CATALOG_BY_ID } from '../../data/catalog';
import { getPlacementWorldPosition } from '../../utils/grid';
import { CutawayRoom } from './CutawayRoom';
import { FurnitureItem } from './FurnitureItem';
import { PlacementGhost } from './PlacementGhost';

type Props = {
  onOpenLibrary?: () => void;
  onOpenCalendar?: () => void;
};

const noRaycast = () => {};

function SceneBackground() {
  const theme = useRoomStore((s) => s.lightTheme);
  const { scene } = useThree();
  useEffect(() => {
    scene.background = new THREE.Color(getThemeBackground(theme));
  }, [scene, theme]);
  return null;
}

function Lights() {
  const theme = useRoomStore((s) => s.lightTheme);
  const config = (() => {
    switch (theme) {
      case 'tarde':
        return { ambient: 0.42, hemiSky: '#FFF0DE', hemiGround: '#C49A8F', hemi: 0.56, dirColor: '#FFC47C', dirIntensity: 1.65, dirPos: [-5, 3.5, 2.5] as [number, number, number] };
      case 'noche':
        return { ambient: 0.42, hemiSky: '#CBD8FF', hemiGround: '#5B4E73', hemi: 0.5, dirColor: '#B9C8FF', dirIntensity: 0.6, dirPos: [-3, 5.5, 3] as [number, number, number] };
      case 'dia':
      default:
        return { ambient: 0.52, hemiSky: '#FFF7FC', hemiGround: '#C7A9C9', hemi: 0.62, dirColor: '#FFF1DC', dirIntensity: 1.55, dirPos: [-4, 6, 4] as [number, number, number] };
    }
  })();

  return (
    <>
      <ambientLight intensity={config.ambient} />
      <hemisphereLight args={[config.hemiSky, config.hemiGround, config.hemi]} />
      <directionalLight
        position={config.dirPos}
        intensity={config.dirIntensity}
        color={config.dirColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
    </>
  );
}

function RoomContent({ onOpenLibrary, onOpenCalendar }: Props) {
  const items = useRoomStore((s) => s.items);
  const mode = useRoomStore((s) => s.mode);
  const theme = useRoomStore((s) => s.lightTheme);
  return (
    <group>
      <CutawayRoom />
      <ContactShadows
        position={[0, 0.004, 0]}
        scale={6.4}
        opacity={theme === 'noche' ? 0.22 : 0.32}
        blur={2.6}
        far={3.2}
        resolution={512}
        frames={1}
        color={theme === 'noche' ? '#151D36' : '#8B6B7B'}
        raycast={noRaycast}
      />
      {items.map((item) => (
        <FurnitureItem key={item.id} item={item} onOpenLibrary={onOpenLibrary} onOpenCalendar={onOpenCalendar} />
      ))}
      {mode === 'editar' && <PlacementGhost />}
    </group>
  );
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

  const defaultTarget = new THREE.Vector3(-0.15, 1.0, -0.15);
  const defaultPos = new THREE.Vector3(8.6, 6.5, 8.6);

  useFrame((_, delta) => {
    let desiredTarget = defaultTarget;
    let desiredPos = defaultPos;
    const aspect = size.width / Math.max(1, size.height);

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
        const dist = Math.max(distH, distW) * 1.18;
        desiredTarget = target;
        desiredPos = new THREE.Vector3(p[0], 1.05, p[2] + dist);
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
        const dist = Math.max(distH, distW) * (dayView ? 1.05 : 1.28);
        const yTarget = dayView ? 1.05 : 1.08;
        const yPos = dayView ? 1.08 : 1.16;
        if (cal.rotation === 270 || cal.rotation === 90) {
          desiredTarget = new THREE.Vector3(p[0] + 0.05, p[1] + yTarget, p[2]);
          desiredPos = new THREE.Vector3(p[0] + dist, p[1] + yPos, p[2]);
        } else {
          desiredTarget = new THREE.Vector3(p[0], p[1] + yTarget, p[2] + 0.05);
          desiredPos = new THREE.Vector3(p[0], p[1] + yPos, p[2] + dist);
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
      maxDistance={15}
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
      shadows
      dpr={[1, 1.8]}
      camera={{ fov: 28, position: [8.6, 6.5, 8.6], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: false }}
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
