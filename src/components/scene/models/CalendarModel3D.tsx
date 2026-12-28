import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { dayFromUV, dateKey, makeCalendarTexture, parseMonthKey } from '../../../lib/calendarTexture';
import type { ThreeEvent } from '@react-three/fiber';
import { CalendarDaySheet } from '../../hud/CalendarDaySheet';
import { tintColor } from '../../../lib/variantColor';

type Props = { ghost?: boolean; valid?: boolean; colorVariant?: string };

const noRaycast = () => {};

function CalendarPaper({ ghost, valid, colorVariant }: { ghost?: boolean; valid?: boolean; colorVariant?: string }) {
  const ghostColor = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : null;
  const frameColor = ghostColor ?? tintColor('#E8D9C8', colorVariant);
  const railColor = ghostColor ?? tintColor('#D8C9B8', colorVariant);
  const supportColor = ghostColor ?? tintColor('#B99677', colorVariant);
  const events = useLibraryStore((s) => s.events);
  const calendarViewMonth = useRoomStore((s) => s.calendarViewMonth);
  const selectedDate = useRoomStore((s) => s.calendarCursor);
  const hoveredDate = useRoomStore((s) => s.calendarHoveredDate);
  const calendarView = useRoomStore((s) => s.calendarView);
  const setCalendarCursor = useRoomStore((s) => s.setCalendarCursor);
  const setCalendarView = useRoomStore((s) => s.setCalendarView);
  const setCalendarHoveredDate = useRoomStore((s) => s.setCalendarHoveredDate);
  const focusMode = useRoomStore((s) => s.focusMode);
  const theme = useRoomStore((s) => s.lightTheme);
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);
  // Papel mate sin reflejos: tinte sutil por tema para contraste uniforme de borde a borde.
  const paperTint = theme === 'noche' ? '#E9E6F0' : theme === 'tarde' ? '#FFF6EA' : '#FFFFFF';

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

  // Esperamos a que la cámara termine el encuadre antes de mostrar la hoja del día.
  const [sheetVisible, setSheetVisible] = useState(false);
  useEffect(() => {
    if (calendarView !== 'day' || ghost) {
      setSheetVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setSheetVisible(true), 380);
    return () => window.clearTimeout(timer);
  }, [calendarView, ghost]);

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
    <group>
      <mesh
        position={[0, 1.05, 0.06]}
        onPointerMove={handleMove}
        onPointerOut={() => setCalendarHoveredDate(null)}
        onClick={handleClick}
      >
        <boxGeometry args={[0.88, 1.08, 0.04]} />
        <meshBasicMaterial ref={materialRef} color={ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : paperTint} map={ghost ? undefined : texture} toneMapped={false} />
      </mesh>

      {/* Pages thickness */}
      <mesh position={[0, 1.05, 0.03]} raycast={noRaycast}>
        <boxGeometry args={[0.84, 1.04, 0.02]} />
        <meshStandardMaterial color="#EFE5D8" roughness={0.95} />
      </mesh>

      {/* Back board */}
      <RoundedBox args={[0.94, 1.16, 0.03]} radius={0.03} smoothness={4} position={[0, 1.05, 0.005]} raycast={noRaycast}>
        <meshStandardMaterial color={frameColor} roughness={0.88} />
      </RoundedBox>

      {focusMode === 'calendario' && sheetVisible && !ghost && (
        <Html
          transform
          position={[0, 1.05, 0.095]}
          distanceFactor={1.15}
          style={{ width: '360px', height: '470px', pointerEvents: 'auto' }}
        >
          <div style={{ width: '100%', height: '100%' }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <CalendarDaySheet />
          </div>
        </Html>
      )}

      {/* Spiral */}
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} position={[-0.36 + i * 0.065, 1.62, 0.09]} rotation={[0, 0, Math.PI / 2]} raycast={noRaycast}>
          <torusGeometry args={[0.028, 0.006, 8, 18, Math.PI]} />
          <meshStandardMaterial color="#B6B9C3" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.62, 0.075]} raycast={noRaycast}>
        <boxGeometry args={[0.8, 0.05, 0.02]} />
        <meshStandardMaterial color={railColor} roughness={0.8} />
      </mesh>

      {/* Soporte delgado pegado a la pared (sin repisa horizontal flotante). */}
      <RoundedBox args={[0.1, 0.26, 0.04]} radius={0.016} smoothness={4} position={[0, 0.62, -0.03]} rotation={[-0.18, 0, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={supportColor} roughness={0.75} metalness={0.04} />
      </RoundedBox>

      {/* Cord moved to the LEFT so it doesn't cover day 6 */}
      <mesh position={[-0.34, 1.62, 0.09]} raycast={noRaycast}>
        <torusGeometry args={[0.065, 0.008, 10, 24]} />
        <meshStandardMaterial color="#C9A070" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[-0.34, 1.69, 0.09]} raycast={noRaycast}>
        <sphereGeometry args={[0.018, 14, 14]} />
        <meshStandardMaterial color="#D7B487" roughness={0.55} />
      </mesh>
    </group>
  );
}

export function CalendarModel3D({ ghost = false, valid = true, colorVariant }: Props) {
  const opacity = ghost ? 0.55 : 1;
  return (
    <group>
      <CalendarPaper ghost={ghost} valid={valid} colorVariant={colorVariant} />
      {ghost && (
        <mesh position={[0, 1.05, 0.06]} raycast={noRaycast}>
          <boxGeometry args={[0.88, 1.08, 0.04]} />
          <meshStandardMaterial color={valid ? '#D8F2D8' : '#F2CFCF'} transparent opacity={opacity} />
        </mesh>
      )}
    </group>
  );
}
