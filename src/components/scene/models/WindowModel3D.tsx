import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { LightTheme } from '../../../store/useRoomStore';
import {
  curtainHex,
  frameHex,
  type CurtainColorId,
  type WindowFrameId,
} from '../../../data/roomSurfaces';
import { makeTexture } from '../../../lib/canvas';
import { useReducedMotion } from '../../../lib/motion';

type Props = {
  theme: LightTheme;
  curtainColor: CurtainColorId;
  windowFrame: WindowFrameId;
};

const noRaycast = () => {};

/** Paisaje procedural detrás del vidrio, reactivo al tema de luz. */
function makeExteriorTexture(theme: LightTheme): THREE.CanvasTexture {
  return makeTexture(512, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    if (theme === 'noche') {
      sky.addColorStop(0, '#1E2D57');
      sky.addColorStop(0.55, '#18264A');
      sky.addColorStop(1, '#101A35');
    } else if (theme === 'tarde') {
      sky.addColorStop(0, '#FFD8AC');
      sky.addColorStop(0.45, '#F7B98F');
      sky.addColorStop(1, '#D98E78');
    } else {
      sky.addColorStop(0, '#BCE7F4');
      sky.addColorStop(0.55, '#D9F0EA');
      sky.addColorStop(1, '#F4F2D8');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);

    if (theme === 'noche') {
      ctx.fillStyle = '#F6F1D8';
      ctx.beginPath();
      ctx.arc(386, 118, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E2D57';
      ctx.beginPath();
      ctx.arc(400, 108, 29, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 26; i++) {
        const x = (i * 97) % 480 + 16;
        const y = (i * 53) % 220 + 20;
        ctx.globalAlpha = 0.35 + ((i * 7) % 5) * 0.12;
        ctx.fillStyle = '#FFF7DB';
        ctx.beginPath();
        ctx.arc(x, y, i % 4 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      const sunX = theme === 'tarde' ? 350 : 392;
      const sunY = theme === 'tarde' ? 170 : 128;
      ctx.fillStyle = theme === 'tarde' ? '#FFDCA8' : '#FFF8D8';
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(sunX, sunY, theme === 'tarde' ? 44 : 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = theme === 'tarde' ? 0.28 : 0.18;
      ctx.beginPath();
      ctx.arc(sunX, sunY, theme === 'tarde' ? 72 : 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.36)';
      for (const [x, y, w] of [[74, 138, 92], [238, 94, 70], [150, 210, 58]]) {
        ctx.beginPath();
        ctx.ellipse(x, y, w, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = theme === 'noche' ? '#223652' : theme === 'tarde' ? '#B07D70' : '#A2C8A6';
    ctx.beginPath();
    ctx.moveTo(0, 392);
    ctx.quadraticCurveTo(120, 320, 250, 392);
    ctx.quadraticCurveTo(390, 332, 512, 384);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme === 'noche' ? '#18273F' : theme === 'tarde' ? '#946A60' : '#7FAF87';
    ctx.beginPath();
    ctx.moveTo(0, 442);
    ctx.quadraticCurveTo(150, 388, 290, 444);
    ctx.quadraticCurveTo(420, 412, 512, 442);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme === 'noche' ? '#1D3148' : theme === 'tarde' ? '#876056' : '#6F9E78';
    for (const [x, y, r] of [[70, 448, 34], [140, 468, 26], [330, 454, 30], [430, 468, 28]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, Math.PI, 0);
      ctx.fill();
    }
  });
}

/** Cortina con pliegues reales: malla deformada, no un tubo rígido. */
function makeCurtainGeometry(side: -1 | 1): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(0.52, 1.34, 14, 22);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const t = (y + 0.67) / 1.34;
    const fold = Math.sin((x / 0.52) * Math.PI * 5.5) * 0.052;
    const taper = 0.35 + t * 0.65;
    const nx = side * 0.55 + x * (0.74 - t * 0.1) - side * (1 - t) * 0.05;
    const nz = 0.2 + fold * taper + Math.sin(t * Math.PI) * 0.02;
    position.setXYZ(i, nx, y, nz);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function Leaf({ cx, frame, glass }: { cx: number; frame: string; glass: THREE.Texture }) {
  const mats = useMemo(() => (
    <meshStandardMaterial color={frame} roughness={0.68} metalness={0.02} />
  ), [frame]);
  return (
    <group position={[cx, 0, 0.11]}>
      <mesh position={[0, 0, -0.008]} raycast={noRaycast}>
        <planeGeometry args={[0.72, 1.22]} />
        <meshBasicMaterial map={glass} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.012]} raycast={noRaycast}>
        <planeGeometry args={[0.7, 1.2]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.09} depthWrite={false} />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <RoundedBox key={x} args={[0.05, 1.28, 0.055]} radius={0.016} smoothness={3} position={[x, 0, 0.02]} castShadow raycast={noRaycast}>
          {mats}
        </RoundedBox>
      ))}
      {[-0.62, 0.62, 0].map((y) => (
        <RoundedBox key={y} args={[0.74, y === 0 ? 0.035 : 0.05, 0.055]} radius={0.016} smoothness={3} position={[0, y, 0.02]} castShadow raycast={noRaycast}>
          {mats}
        </RoundedBox>
      ))}
    </group>
  );
}

export function WindowModel3D({ theme, curtainColor, windowFrame }: Props) {
  const curtainGroup = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const frame = frameHex(windowFrame);
  const frameDark = useMemo(() => new THREE.Color(frame).multiplyScalar(0.82).getStyle(), [frame]);
  const curtain = curtainHex(curtainColor);
  const curtainLight = useMemo(() => new THREE.Color(curtain).lerp(new THREE.Color('#FFFFFF'), 0.2).getStyle(), [curtain]);

  const exterior = useMemo(() => makeExteriorTexture(theme), [theme]);
  useEffect(() => () => exterior.dispose(), [exterior]);

  const curtainGeometries = useMemo(() => [makeCurtainGeometry(-1), makeCurtainGeometry(1)], []);
  useEffect(() => () => curtainGeometries.forEach((geometry) => geometry.dispose()), [curtainGeometries]);

  useFrame(({ clock }) => {
    if (!curtainGroup.current || reducedMotion) return;
    const t = clock.getElapsedTime();
    curtainGroup.current.rotation.z = Math.sin(t * 0.6) * 0.012;
    curtainGroup.current.rotation.y = Math.sin(t * 0.42 + 1.2) * 0.018;
  });

  const beamColor = theme === 'noche' ? '#8FA7FF' : theme === 'tarde' ? '#FFC98A' : '#FFF0C8';
  const beamOpacity = theme === 'noche' ? 0.04 : theme === 'tarde' ? 0.11 : 0.09;

  return (
    <group position={[-2.39, 1.62, 1.25]} rotation={[0, Math.PI / 2, 0]}>
      {/* Nicho encastrado en el espesor de pared (no atraviesa el dorso). */}
      <RoundedBox args={[1.92, 1.64, 0.18]} radius={0.05} smoothness={4} position={[0, 0, -0.01]} castShadow receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color={frameDark} roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[1.76, 1.48, 0.1]} radius={0.035} smoothness={4} position={[0, 0, 0.04]} castShadow raycast={noRaycast}>
        <meshStandardMaterial color={frame} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[1.62, 1.34, 0.04]} radius={0.02} smoothness={3} position={[0, 0, 0.075]} raycast={noRaycast}>
        <meshStandardMaterial color={frameDark} roughness={0.74} />
      </RoundedBox>

      {/* Paisaje exterior (capas detrás del vidrio) */}
      <mesh position={[0, 0, 0.085]} raycast={noRaycast}>
        <planeGeometry args={[1.56, 1.28]} />
        <meshBasicMaterial map={exterior} toneMapped={false} />
      </mesh>

      <Leaf cx={-0.4} frame={frame} glass={exterior} />
      <Leaf cx={0.4} frame={frame} glass={exterior} />
      <RoundedBox args={[0.06, 1.34, 0.07]} radius={0.018} smoothness={3} position={[0, 0, 0.145]} castShadow raycast={noRaycast}>
        <meshStandardMaterial color={frame} roughness={0.68} />
      </RoundedBox>

      {/* Manijas */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.085, -0.06, 0.2]}>
          <mesh castShadow raycast={noRaycast}>
            <sphereGeometry args={[0.028, 12, 12]} />
            <meshStandardMaterial color="#D9BC8E" metalness={0.45} roughness={0.4} />
          </mesh>
          <mesh position={[side * 0.015, -0.08, 0.008]} rotation={[0, 0, side * 0.18]} castShadow raycast={noRaycast}>
            <cylinderGeometry args={[0.012, 0.012, 0.17, 10]} />
            <meshStandardMaterial color="#E5CBA0" metalness={0.5} roughness={0.36} />
          </mesh>
        </group>
      ))}

      {/* Haz de luz suave hacia el interior (solo día/tarde) */}
      {theme !== 'noche' && (
        <mesh position={[0.95, -0.72, 0.25]} rotation={[-Math.PI / 2, 0, 0.18]} raycast={noRaycast}>
          <planeGeometry args={[1.15, 1.9]} />
          <meshBasicMaterial color={beamColor} transparent opacity={beamOpacity} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Alféizar con ménsulas y una macetita */}
      <RoundedBox args={[2.04, 0.1, 0.34]} radius={0.035} smoothness={4} position={[0, -0.76, 0.14]} castShadow receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color="#F4E2C9" roughness={0.74} />
      </RoundedBox>
      {[-0.72, 0.72].map((x) => (
        <RoundedBox key={x} args={[0.12, 0.2, 0.16]} radius={0.025} smoothness={3} position={[x, -0.87, 0.18]} rotation={[0, 0, x < 0 ? 0.22 : -0.22]} castShadow raycast={noRaycast}>
          <meshStandardMaterial color="#E7CEAF" roughness={0.8} />
        </RoundedBox>
      ))}
      <mesh position={[0.68, -0.64, 0.21]} castShadow raycast={noRaycast}>
        <cylinderGeometry args={[0.075, 0.055, 0.13, 14]} />
        <meshStandardMaterial color="#C87F62" roughness={0.82} />
      </mesh>
      {[-0.05, 0.02, 0.06].map((dx, i) => (
        <mesh key={i} position={[0.68 + dx, -0.52 + i * 0.015, 0.21]} rotation={[0, 0, dx * 4]} castShadow raycast={noRaycast}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color={i % 2 ? '#7FAE7A' : '#94BE86'} roughness={0.85} />
        </mesh>
      ))}

      {/* Barral, argollas y cortinas deformadas */}
      <mesh position={[0, 0.75, 0.2]} rotation={[0, 0, Math.PI / 2]} castShadow raycast={noRaycast}>
        <cylinderGeometry args={[0.022, 0.022, 2.0, 12]} />
        <meshStandardMaterial color="#C79562" metalness={0.25} roughness={0.52} />
      </mesh>
      {[-0.7, -0.38, 0.38, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.735, 0.2]} rotation={[0, Math.PI / 2, 0]} castShadow raycast={noRaycast}>
          <torusGeometry args={[0.037, 0.01, 8, 18]} />
          <meshStandardMaterial color="#E8CE9A" metalness={0.35} roughness={0.42} />
        </mesh>
      ))}
      <group ref={curtainGroup}>
        <mesh geometry={curtainGeometries[0]} castShadow receiveShadow raycast={noRaycast}>
          <meshStandardMaterial color={curtain} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={curtainGeometries[1]} castShadow receiveShadow raycast={noRaycast}>
          <meshStandardMaterial color={curtainLight} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.55, -0.16, 0.26]} castShadow raycast={noRaycast}>
          <torusGeometry args={[0.075, 0.016, 8, 18]} />
          <meshStandardMaterial color="#D9B98F" roughness={0.68} />
        </mesh>
      ))}
    </group>
  );
}
