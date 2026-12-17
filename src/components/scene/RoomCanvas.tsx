import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, getThemeBackground } from '../../store/useRoomStore';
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
        return {
          ambient: 0.42,
          hemiSky: '#FFF0DE',
          hemiGround: '#C49A8F',
          hemi: 0.56,
          dirColor: '#FFC47C',
          dirIntensity: 1.65,
          dirPos: [-5, 3.5, 2.5] as [number, number, number],
        };
      case 'noche':
        return {
          ambient: 0.42,
          hemiSky: '#CBD8FF',
          hemiGround: '#5B4E73',
          hemi: 0.5,
          dirColor: '#B9C8FF',
          dirIntensity: 0.6,
          dirPos: [-3, 5.5, 3] as [number, number, number],
        };
      case 'dia':
      default:
        return {
          ambient: 0.52,
          hemiSky: '#FFF7FC',
          hemiGround: '#C7A9C9',
          hemi: 0.62,
          dirColor: '#FFF1DC',
          dirIntensity: 1.55,
          dirPos: [-4, 6, 4] as [number, number, number],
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
