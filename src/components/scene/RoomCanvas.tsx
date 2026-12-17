import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useRoomStore, getThemeBackground } from '../../store/useRoomStore';
import { CutawayRoom } from './CutawayRoom';
import { FurnitureItem } from './FurnitureItem';
import { PlacementGhost } from './PlacementGhost';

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
          ambient: 0.55,
          hemiSky: '#FFD8B0',
          hemiGround: '#8C6A5A',
          hemi: 0.45,
          dirColor: '#FFCC99',
          dirIntensity: 1.1,
          dirPos: [4, 6, 3] as [number, number, number],
        };
      case 'noche':
        return {
          ambient: 0.25,
          hemiSky: '#7A8BC2',
          hemiGround: '#1A1F35',
          hemi: 0.25,
          dirColor: '#9DB4FF',
          dirIntensity: 0.55,
          dirPos: [3, 5, 4] as [number, number, number],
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

function RoomContent() {
  const items = useRoomStore((s) => s.items);
  const mode = useRoomStore((s) => s.mode);

  return (
    <group>
      <CutawayRoom />
      {items.map((item) => (
        <FurnitureItem key={item.id} item={item} />
      ))}
      {mode === 'editar' && <PlacementGhost />}
    </group>
  );
}

function CameraSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(-0.2, 1.0, -0.2);
  }, [camera]);
  return null;
}

export function RoomCanvas() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ fov: 28, position: [7.2, 5.4, 7.2], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: false }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <SceneBackground />
      <CameraSetup />
      <Lights />
      <Suspense fallback={null}>
        <RoomContent />
      </Suspense>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[-0.2, 1.0, -0.2]}
        minDistance={4.5}
        maxDistance={14}
        minPolarAngle={0.55}
        maxPolarAngle={1.28}
        minAzimuthAngle={0.15}
        maxAzimuthAngle={1.42}
        enablePan={false}
      />
    </Canvas>
  );
}
