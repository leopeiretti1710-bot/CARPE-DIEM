const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/CalendarModel3D.tsx','utf8');

const old = `import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { dayFromUV, makeCalendarTexture, parseMonthKey } from '../../../lib/calendarTexture';
import type { ThreeEvent } from '@react-three/fiber';

type Props = { ghost?: boolean; valid?: boolean; year?: number; month?: number };

const noRaycast = () => {};

function CalendarPaper({ ghost, valid }: { ghost?: boolean; valid?: boolean }) {
  const events = useLibraryStore((s) => s.events);
  const calendarViewMonth = useRoomStore((s) => s.calendarViewMonth);
  const selectedDate = useRoomStore((s) => s.calendarCursor);
  const setCalendarCursor = useRoomStore((s) => s.setCalendarCursor);
  const setCalendarViewMonth = useRoomStore((s) => s.setCalendarViewMonth);
  const setCalendarView = useRoomStore((s) => s.setCalendarView);
  const focusMode = useRoomStore((s) => s.focusMode);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const group = useRef<THREE.Group>(null);
  const prevMonth = useRef(calendarViewMonth);

  const { year, month } = useMemo(() => parseMonthKey(calendarViewMonth), [calendarViewMonth]);

  const texture = useMemo(
    () => makeCalendarTexture({ year, month, events, selectedDate, hoveredDay }),
    [year, month, events, selectedDate, hoveredDay],
  );

  useEffect(() => () => { texture.dispose(); }, [texture]);

  // small page-flip animation when month changes
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (prevMonth.current !== calendarViewMonth) {
      g.rotation.y = 0.28;
      g.scale.x = 0.96;
      prevMonth.current = calendarViewMonth;
    }
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, 0, 8, delta);
    g.scale.x = THREE.MathUtils.damp(g.scale.x, 1, 8, delta);
  });

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    if (ghost || focusMode !== 'calendario') return;
    if (!e.uv) { setHoveredDay(null); return; }
    setHoveredDay(dayFromUV(e.uv.x, e.uv.y, year, month));
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (ghost || focusMode !== 'calendario' || !e.uv) return;
    e.stopPropagation();
    const day = dayFromUV(e.uv.x, e.uv.y, year, month);
    if (!day) return;
    const key = \`\${year}-\${String(month).padStart(2,'0')}-\${String(day).padStart(2,'0')}\`;
    setCalendarViewMonth(calendarViewMonth);
    setCalendarCursor(key);
    setCalendarView('day');
    window.dispatchEvent(new CustomEvent('calendar-action', { detail: 'open-day' }));
  };

  return (
    <group ref={group}>
      {/* Paper block */}
      <mesh castShadow receiveShadow position={[0, 1.05, 0.06]} onPointerMove={handleMove} onPointerOut={() => setHoveredDay(null)} onClick={handleClick}>
        <boxGeometry args={[0.88, 1.08, 0.04]} />
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#FFF9F1'} map={ghost ? undefined : texture} roughness={0.92} />
      </mesh>

      {/* Pages thickness */}
      <mesh position={[0, 1.05, 0.03]}>
        <boxGeometry args={[0.84, 1.04, 0.02]} />
        <meshStandardMaterial color="#EFE5D8" roughness={0.95} />
      </mesh>

      {/* Back board */}
      <RoundedBox args={[0.94, 1.16, 0.03]} radius={0.03} smoothness={4} position={[0, 1.05, 0.005]} castShadow receiveShadow>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#E8D9C8'} roughness={0.88} />
      </RoundedBox>

      {/* Spiral */}
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} position={[-0.36 + i * 0.065, 1.62, 0.09]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <torusGeometry args={[0.028, 0.006, 8, 18, Math.PI]} />
          <meshStandardMaterial color="#B6B9C3" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.62, 0.075]} castShadow>
        <boxGeometry args={[0.8, 0.05, 0.02]} />
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#D8C9B8'} roughness={0.8} />
      </mesh>

      {/* Base */}
      <RoundedBox args={[0.92, 0.07, 0.62]} radius={0.03} smoothness={4} position={[0, 0.42, 0.18]} castShadow receiveShadow>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#C9A889'} roughness={0.75} metalness={0.04} />
      </RoundedBox>
      <RoundedBox args={[0.18, 0.46, 0.08]} radius={0.02} smoothness={4} position={[0, 0.72, 0.1]} rotation={[-0.24, 0, 0]} castShadow>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#B99677'} roughness={0.75} metalness={0.04} />
      </RoundedBox>

      {/* Small hanging cord moved to the LEFT so it doesn't cover day 6 */}
      <mesh position={[-0.34, 1.62, 0.09]} castShadow raycast={noRaycast}>
        <torusGeometry args={[0.065, 0.008, 10, 24]} />
        <meshStandardMaterial color="#C9A070" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[-0.34, 1.69, 0.09]} castShadow raycast={noRaycast}>
        <sphereGeometry args={[0.018, 14, 14]} />
        <meshStandardMaterial color="#D7B487" roughness={0.55} />
      </mesh>
    </group>
  );
}`;

const neu = `import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { dayFromUV, dateKey, makeCalendarTexture, parseMonthKey } from '../../../lib/calendarTexture';
import type { ThreeEvent } from '@react-three/fiber';
import { CalendarDaySheet } from '../../hud/CalendarDaySheet';

type Props = { ghost?: boolean; valid?: boolean };

const noRaycast = () => {};

function CalendarPaper({ ghost, valid }: { ghost?: boolean; valid?: boolean }) {
  const events = useLibraryStore((s) => s.events);
  const calendarViewMonth = useRoomStore((s) => s.calendarViewMonth);
  const selectedDate = useRoomStore((s) => s.calendarCursor);
  const hoveredDate = useRoomStore((s) => s.calendarHoveredDate);
  const calendarView = useRoomStore((s) => s.calendarView);
  const setCalendarCursor = useRoomStore((s) => s.setCalendarCursor);
  const setCalendarView = useRoomStore((s) => s.setCalendarView);
  const setCalendarHoveredDate = useRoomStore((s) => s.setCalendarHoveredDate);
  const focusMode = useRoomStore((s) => s.focusMode);
  const group = useRef<THREE.Group>(null);
  const flip = useRef(0);
  const prevMonth = useRef(calendarViewMonth);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);

  const { year, month } = useMemo(() => parseMonthKey(calendarViewMonth), [calendarViewMonth]);
  const hoveredDay = useMemo(() => {
    if (!hoveredDate) return null;
    const p = parseMonthKey(hoveredDate.slice(0, 7));
    if (p.year !== year || p.month !== month) return null;
    return Number(hoveredDate.slice(8, 10));
  }, [hoveredDate, year, month]);

  const texture = useMemo(
    () => makeCalendarTexture({ year, month, events, selectedDate, hoveredDay }),
    [year, month, events, selectedDate, hoveredDay],
  );

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.map = texture;
      materialRef.current.needsUpdate = true;
    }
    return () => { texture.dispose(); };
  }, [texture]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (prevMonth.current !== calendarViewMonth) {
      flip.current = 1;
      prevMonth.current = calendarViewMonth;
    }
    if (flip.current > 0) {
      flip.current = Math.max(0, flip.current - delta * 4.5);
      const t = 1 - flip.current;
      g.rotation.y = Math.sin(t * Math.PI) * 0.18;
      g.position.y = Math.sin(t * Math.PI) * 0.015;
      g.scale.x = 1 - Math.sin(t * Math.PI) * 0.03;
    } else {
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, 0, 8, delta);
      g.position.y = THREE.MathUtils.damp(g.position.y, 0, 8, delta);
      g.scale.x = THREE.MathUtils.damp(g.scale.x, 1, 8, delta);
    }
  });

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    if (ghost || focusMode !== 'calendario' || calendarView === 'day') return;
    if (!e.uv) { setCalendarHoveredDate(null); return; }
    const day = dayFromUV(e.uv.x, e.uv.y, year, month);
    setCalendarHoveredDate(day ? dateKey(year, month, day) : null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (ghost || focusMode !== 'calendario' || calendarView === 'day' || !e.uv) return;
    e.stopPropagation();
    const day = dayFromUV(e.uv.x, e.uv.y, year, month);
    if (!day) return;
    const key = dateKey(year, month, day);
    setCalendarCursor(key);
    setCalendarView('day');
  };

  return (
    <group ref={group}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 1.05, 0.06]}
        onPointerMove={handleMove}
        onPointerOut={() => setCalendarHoveredDate(null)}
        onClick={handleClick}
      >
        <boxGeometry args={[0.88, 1.08, 0.04]} />
        <meshStandardMaterial ref={materialRef} color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#FFF9F1'} map={ghost ? undefined : texture} roughness={0.92} />
      </mesh>

      {/* Pages thickness */}
      <mesh position={[0, 1.05, 0.03]} raycast={noRaycast}>
        <boxGeometry args={[0.84, 1.04, 0.02]} />
        <meshStandardMaterial color="#EFE5D8" roughness={0.95} />
      </mesh>

      {/* Back board */}
      <RoundedBox args={[0.94, 1.16, 0.03]} radius={0.03} smoothness={4} position={[0, 1.05, 0.005]} castShadow receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#E8D9C8'} roughness={0.88} />
      </RoundedBox>

      {focusMode === 'calendario' && calendarView === 'day' && !ghost && (
        <Html
          transform
          position={[0, 1.05, 0.095]}
          distanceFactor={1.15}
          style={{ width: '360px', height: '470px', pointerEvents: 'auto' }}
        >
          <CalendarDaySheet />
        </Html>
      )}

      {/* Spiral */}
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} position={[-0.36 + i * 0.065, 1.62, 0.09]} rotation={[0, 0, Math.PI / 2]} castShadow raycast={noRaycast}>
          <torusGeometry args={[0.028, 0.006, 8, 18, Math.PI]} />
          <meshStandardMaterial color="#B6B9C3" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.62, 0.075]} castShadow raycast={noRaycast}>
        <boxGeometry args={[0.8, 0.05, 0.02]} />
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#D8C9B8'} roughness={0.8} />
      </mesh>

      {/* Base */}
      <RoundedBox args={[0.92, 0.07, 0.62]} radius={0.03} smoothness={4} position={[0, 0.42, 0.18]} castShadow receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#C9A889'} roughness={0.75} metalness={0.04} />
      </RoundedBox>
      <RoundedBox args={[0.18, 0.46, 0.08]} radius={0.02} smoothness={4} position={[0, 0.72, 0.1]} rotation={[-0.24, 0, 0]} castShadow raycast={noRaycast}>
        <meshStandardMaterial color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#B99677'} roughness={0.75} metalness={0.04} />
      </RoundedBox>

      {/* Cord moved to the LEFT so it doesn't cover day 6 */}
      <mesh position={[-0.34, 1.62, 0.09]} castShadow raycast={noRaycast}>
        <torusGeometry args={[0.065, 0.008, 10, 24]} />
        <meshStandardMaterial color="#C9A070" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[-0.34, 1.69, 0.09]} castShadow raycast={noRaycast}>
        <sphereGeometry args={[0.018, 14, 14]} />
        <meshStandardMaterial color="#D7B487" roughness={0.55} />
      </mesh>
    </group>
  );
}`;
if(!s.includes(old)) throw new Error('NOT FOUND');
fs.writeFileSync('src/components/scene/models/CalendarModel3D.tsx', s.replace(old, neu));
console.log('ok');
