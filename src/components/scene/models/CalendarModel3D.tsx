import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { makeTexture, roundedRect } from '../../../lib/canvas';
import type { CalendarEvent } from '../../../data/library';

type Props = { ghost?: boolean; valid?: boolean; year?: number; month?: number };

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const noRaycast = () => {};

function drawCalendarTexture(year: number, month: number, events: CalendarEvent[]): THREE.CanvasTexture {
  return makeTexture(1024, 1280, (ctx) => {
    const m = Math.max(1, Math.min(12, month));
    const pad = (n: number) => String(n).padStart(2, '0');
    const prefix = `${year}-${pad(m)}-`;

    ctx.fillStyle = '#FFF9F1';
    roundedRect(ctx, 8, 8, 1008, 1264, 40);
    ctx.fill();
    ctx.strokeStyle = '#E8D7C6';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Cabecera editorial coral.
    const header = ctx.createLinearGradient(0, 0, 1024, 210);
    header.addColorStop(0, '#F29487');
    header.addColorStop(1, '#E26D63');
    ctx.fillStyle = header;
    roundedRect(ctx, 8, 8, 1008, 210, 40);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.arc(905, 66, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 86px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${MESES[m - 1]} ${year}`, 58, 145);

    ctx.fillStyle = '#8C6A7C';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const gridX = 52;
    const gridY = 292;
    const cellW = (1024 - gridX * 2) / 7;
    DIAS.forEach((dia, i) => ctx.fillText(dia, gridX + cellW * (i + 0.5), gridY));

    const first = new Date(year, m - 1, 1);
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(year, m, 0).getDate();
    const rows = Math.ceil((offset + days) / 7);
    const cellH = (1280 - gridY - 70) / Math.max(rows, 5);
    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === m;
    const eventDays = new Set(
      events.filter((event) => event.event_date.startsWith(prefix)).map((event) => Number(event.event_date.slice(8, 10))),
    );

    for (let i = 0; i < offset + days; i++) {
      const row = Math.floor(i / 7);
      const col = i % 7;
      const day = i - offset + 1;
      if (day < 1 || day > days) continue;
      const x = gridX + col * cellW;
      const y = gridY + 34 + row * cellH;

      roundedRect(ctx, x + 5, y - 62, cellW - 10, cellH - 12, 22);
      ctx.fillStyle = isCurrentMonth && day === today.getDate() ? '#FDE7E3' : '#FFFFFF';
      ctx.fill();

      const hasEvent = eventDays.has(day);
      ctx.textAlign = 'center';
      ctx.fillStyle = isCurrentMonth && day === today.getDate() ? '#E26D63' : '#4B3B47';
      ctx.font = `bold ${hasEvent ? 56 : 60}px system-ui, sans-serif`;
      ctx.fillText(String(day), x + cellW / 2, y + 6);

      if (hasEvent) {
        ctx.fillStyle = '#72B4E8';
        ctx.beginPath();
        ctx.arc(x + cellW / 2 - 24, y + 32, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F2C14E';
        ctx.beginPath();
        ctx.arc(x + cellW / 2, y + 32, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Clip metálico pintado en la esquina para dar volumen físico.
    ctx.fillStyle = 'rgba(150,130,150,0.18)';
    roundedRect(ctx, 870, 232, 54, 118, 16);
    ctx.fill();
    ctx.fillStyle = '#D8CBD8';
    roundedRect(ctx, 862, 224, 54, 112, 16);
    ctx.fill();
  });
}

export function CalendarModel3D({ ghost = false, valid = true, year, month }: Props) {
  const events = useLibraryStore((s) => s.events);
  const now = new Date();
  const y = year ?? now.getFullYear();
  const m = month ?? now.getMonth() + 1;

  const texture = useMemo(() => drawCalendarTexture(y, m, events), [y, m, events]);
  useEffect(() => () => texture.dispose(), [texture]);

  const boardColor = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#F1D6C4';
  const pageColor = ghost ? (valid ? '#B8F2D3' : '#F8C2C2') : '#FFFBF4';

  return (
    <group>
      {/* Clavo y cordoncito en V */}
      <mesh position={[0, 1.9, -0.02]} castShadow raycast={noRaycast}>
        <sphereGeometry args={[0.038, 12, 12]} />
        <meshStandardMaterial color="#B97D4F" roughness={0.65} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.26, 1.67, 0.0]} rotation={[0, 0, -side * 0.5]} raycast={noRaycast}>
          <cylinderGeometry args={[0.008, 0.008, 0.58, 6]} />
          <meshStandardMaterial color="#C49A78" roughness={0.85} />
        </mesh>
      ))}

      {/* Respaldo redondeado */}
      <RoundedBox args={[1.66, 1.44, 0.075]} radius={0.055} position={[0, 0.73, -0.05]} castShadow receiveShadow>
        <meshStandardMaterial color={boardColor} roughness={0.82} transparent={ghost} opacity={ghost ? 0.65 : 1} />
      </RoundedBox>

      {/* Pila de hojas levemente desfasadas */}
      {[0, 1, 2].map((i) => (
        <RoundedBox
          key={i}
          args={[1.48, 1.24, 0.022]}
          radius={0.022}
          position={[i * 0.006, 0.7 - i * 0.008, -0.006 + i * 0.013]}
          castShadow
          raycast={noRaycast}
        >
          <meshStandardMaterial color={pageColor} roughness={0.9} transparent={ghost} opacity={ghost ? 0.55 : 1} />
        </RoundedBox>
      ))}

      {/* Cara frontal con textura: +Z local, separada del papel para evitar Z-fighting. */}
      <mesh position={[0, 0.7, 0.055]} raycast={noRaycast}>
        <planeGeometry args={[1.46, 1.22]} />
        <meshBasicMaterial map={texture} transparent={ghost} opacity={ghost ? 0.65 : 1} toneMapped={false} />
      </mesh>

      {/* Espiral doble */}
      <mesh position={[0, 1.36, -0.012]} rotation={[0, 0, Math.PI / 2]} raycast={noRaycast}>
        <cylinderGeometry args={[0.015, 0.015, 1.5, 10]} />
        <meshStandardMaterial color="#BFAFC6" metalness={0.5} roughness={0.4} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-0.64 + i * 0.16, 1.36, 0.03]} rotation={[0, 0, Math.PI / 2]} raycast={noRaycast}>
          <torusGeometry args={[0.046, 0.012, 8, 18]} />
          <meshStandardMaterial color="#CDBDCE" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}

      {/* Clip decorativo, inclinado como si levantara una esquina. */}
      <RoundedBox
        args={[0.09, 0.19, 0.028]}
        radius={0.02}
        position={[0.62, 1.1, 0.075]}
        rotation={[0, 0, 0.09]}
        castShadow
        raycast={noRaycast}
      >
        <meshStandardMaterial color="#D8CBD8" metalness={0.4} roughness={0.45} />
      </RoundedBox>
    </group>
  );
}
