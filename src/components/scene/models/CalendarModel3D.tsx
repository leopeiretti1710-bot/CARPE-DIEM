import { useMemo } from 'react';
import { useLibraryStore } from '../../../store/useLibraryStore';

type Props = { ghost?: boolean; valid?: boolean; year?: number; month?: number };

export function CalendarModel3D({ ghost = false, valid = true, year, month }: Props) {
  const events = useLibraryStore((s) => s.events);
  const now = new Date();
  const y = year ?? now.getFullYear();
  const m = month ?? now.getMonth() + 1;

  const days = useMemo(() => new Date(y, m, 0).getDate(), [y, m]);
  const color = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#FFF7EC';

  return (
    <group rotation={[0, 0, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.0, 0.06]} />
        <meshStandardMaterial color={color} roughness={0.85} transparent={ghost} opacity={ghost ? 0.65 : 1} />
      </mesh>
      <mesh position={[0, 0.82, 0.035]}>
        <boxGeometry args={[1.36, 0.14, 0.01]} />
        <meshBasicMaterial color="#F2C6A8" transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </mesh>
      {Array.from({ length: days }).map((_, i) => {
        const col = i % 7;
        const row = Math.floor(i / 7);
        const day = i + 1;
        const date = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const hasEvent = events.some((event) => event.event_date === date);
        return (
          <mesh key={day} position={[-0.56 + col * 0.19, 0.68 - row * 0.13, 0.04]}>
            <planeGeometry args={[0.16, 0.1]} />
            <meshBasicMaterial color={hasEvent ? '#F3A6A6' : '#FFFFFF'} transparent opacity={ghost ? 0.55 : 0.95} />
          </mesh>
        );
      })}
    </group>
  );
}
