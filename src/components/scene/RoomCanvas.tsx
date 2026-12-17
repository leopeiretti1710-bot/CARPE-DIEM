import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, getThemeBackground } from '../../store/useRoomStore';
import { CutawayRoom } from './CutawayRoom';
import { FurnitureItem } from './FurnitureItem';
import { PlacementGhost } from './PlacementGhost';

type Props = {
  onOpenLibrary?: () => void;
  onOpenCalendar?: () => void;
};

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
        return {
          ambient: 0.6,
          hemiSky: '#FFD8B0',
          hemiGround: '#8C6A5A',
          hemi: 0.48,
          dirColor: '#FFCC99',
          dirIntensity: 1.15,
          dirPos: [4, 6, 3] as [number, number, number],
        };
      case 'noche':
        // Luz suave y legible: más ambiental y menos contraste que antes.
        return {
          ambient: 0.46,
          hemiSky: '#C7D2F5',
          hemiGround: '#4C4468',
          hemi: 0.42,
          dirColor: '#DCE4FF',
          dirIntensity: 0.9,
          dirPos: [3.5, 5.5, 4] as [number, number, number],
        };
      case 'dia':
      default:
        return {
          ambient: 0.65,
          hemiSky: '#FFF6E6',
          hemiGround: '#C9A88A',
          hemi: 0.5,
          dirColor: '#FFF2D6',
          dirIntensity: 1.35,
          dirPos: [4, 6.5, 3.5] as [number, number, number],
        };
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
      />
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
        <FurnitureItem
          key={item.id}
          item={item}
          onOpenLibrary={onOpenLibrary}
          onOpenCalendar={onOpenCalendar}
        />
      ))}
      {mode === 'editar' && <PlacementGhost />}
    </group>
  );
}

function CameraSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(-0.15, 1.0, -0.15);
  }, [camera]);
  return null;
}

export function RoomCanvas({ onOpenLibrary, onOpenCalendar }: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      // Cámara inicial más alejada para no tapar la esquina frontal del piso.
      camera={{ fov: 28, position: [8.6, 6.5, 8.6], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: false }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <SceneBackground />
      <CameraSetup />
      <Lights />
      <Suspense fallback={null}>
        <RoomContent onOpenLibrary={onOpenLibrary} onOpenCalendar={onOpenCalendar} />
      </Suspense>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[-0.15, 1.0, -0.15]}
        minDistance={5}
        maxDistance={15}
        minPolarAngle={0.55}
        maxPolarAngle={1.28}
        minAzimuthAngle={0.15}
        maxAzimuthAngle={1.42}
        enablePan={false}
      />
    </Canvas>
  );
}
