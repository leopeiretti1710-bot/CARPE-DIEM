import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { emptyBook, FACE_FIELDS, type BookFace, type LibraryBook } from '../../../data/library';
import { makeTexture, roundedRect } from '../../../lib/canvas';
import { useReducedMotion } from '../../../lib/motion';

type Props = { ghost?: boolean; valid?: boolean };

type Palette = { main: string; dark: string; accent: string; text: string };

const PALETTES: Palette[] = [
  { main: '#E26D63', dark: '#B84F4B', accent: '#FFE3D4', text: '#FFF9F2' },
  { main: '#72B4E8', dark: '#4F86B8', accent: '#DCEFFA', text: '#F7FCFF' },
  { main: '#6BAE75', dark: '#4B8555', accent: '#E1F3E1', text: '#F7FFF6' },
  { main: '#F2C14E', dark: '#C39632', accent: '#FFF1C9', text: '#5A441C' },
  { main: '#9F86C0', dark: '#765F95', accent: '#EDE5F6', text: '#FFF9FF' },
  { main: '#D98F6A', dark: '#A96A4A', accent: '#F9E6D7', text: '#FFF8F1' },
];

const SHELF_CENTERS = [0.12, 0.62, 1.12, 1.62];
const SHELF_TOPS = SHELF_CENTERS.map((y) => y + 0.04);
const noRaycast = () => {};

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function paletteFor(book: LibraryBook): Palette {
  return PALETTES[hashString(`${book.id}|${book.title}`) % PALETTES.length];
}

function bookDimensions(book: LibraryBook) {
  return {
    height: Math.max(0.25, Math.min(0.46, (book.height_cm ?? 21) / 50)),
    thickness: Math.max(0.038, Math.min(0.14, (book.thickness_cm ?? 4) / 90)),
    width: Math.max(0.17, Math.min(0.3, (book.width_cm ?? 15) / 80)),
  };
}

function dimensionsForScale(book: LibraryBook) {
  const { width, thickness } = bookDimensions(book);
  return book.display_mode === 'cover' ? width : thickness;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function makeSpineTexture(book: LibraryBook, palette: Palette): THREE.CanvasTexture {
  return makeTexture(256, 512, (ctx) => {
    ctx.fillStyle = palette.main;
    ctx.fillRect(0, 0, 256, 512);
    roundedRect(ctx, 10, 10, 236, 492, 16);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.fillRect(18, 42, 220, 10);
    ctx.fillRect(18, 460, 220, 10);
    ctx.save();
    ctx.translate(128, 260);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const title = book.title || 'Libro';
    ctx.fillText(title.length > 22 ? `${title.slice(0, 21)}…` : title, 0, 0);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = palette.accent;
    ctx.fillText((book.author || '').slice(0, 24), 0, 34);
    ctx.restore();
    ctx.fillStyle = palette.dark;
    ctx.beginPath();
    ctx.arc(128, 428, 18, 0, Math.PI * 2);
    ctx.fill();
  });
}

function makeCoverTexture(book: LibraryBook, palette: Palette): THREE.CanvasTexture {
  return makeTexture(384, 512, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 384, 512);
    gradient.addColorStop(0, palette.main);
    gradient.addColorStop(1, palette.dark);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 384, 512);
    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.arc(300, 120, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = wrapText(ctx, book.title || 'Libro', 300).slice(0, 4);
    lines.forEach((line, i) => ctx.fillText(line, 34, 180 + i * 48));
    ctx.fillStyle = palette.accent;
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText((book.author || 'Autor desconocido').slice(0, 30), 34, 420);
    ctx.fillRect(34, 440, 120, 5);
  });
}

function makePagesTexture(): THREE.CanvasTexture {
  return makeTexture(128, 256, (ctx) => {
    ctx.fillStyle = '#F4E9D8';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 256; y += 7) {
      ctx.strokeStyle = y % 14 === 0 ? 'rgba(150,116,86,0.28)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(122, y);
      ctx.stroke();
    }
  });
}

function BookBox({ book, ghost }: { book: LibraryBook; ghost?: boolean }) {
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const reducedMotion = useReducedMotion();
  const group = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [realTextures, setRealTextures] = useState<Partial<Record<BookFace, THREE.Texture>>>({});
  const loadedRef = useRef<Partial<Record<BookFace, THREE.Texture>>>({});

  const palette = useMemo(() => paletteFor(book), [book.id, book.title]);
  const procedural = useMemo(
    () => ({
      spine: makeSpineTexture(book, palette),
      cover: makeCoverTexture(book, palette),
      pages: makePagesTexture(),
    }),
    [book.id, book.title, palette],
  );

  useEffect(
    () => () => {
      procedural.spine.dispose();
      procedural.cover.dispose();
      procedural.pages.dispose();
    },
    [procedural],
  );

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let alive = true;
    loadedRef.current = {};
    setRealTextures({});
    (Object.keys(FACE_FIELDS) as BookFace[]).forEach((face) => {
      const url = faceUrls[`${book.id}:${face}`];
      if (!url) return;
      loader.load(url, (texture) => {
        if (!alive) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        loadedRef.current[face] = texture;
        setRealTextures({ ...loadedRef.current });
      });
    });
    return () => {
      alive = false;
      Object.values(loadedRef.current).forEach((texture) => texture?.dispose());
      loadedRef.current = {};
    };
  }, [book.id, faceUrls]);

  useFrame((_, delta) => {
    if (!group.current || reducedMotion || ghost) return;
    const target = hovered ? 0.085 : 0;
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, target, 9, delta);
  });

  const { height, thickness, width } = bookDimensions(book);
  const scaleX = book.display_mode === 'cover' ? width : thickness;
  const scaleZ = book.display_mode === 'cover' ? thickness : width;
  const frontFace: BookFace = book.display_mode === 'cover' ? 'cover' : 'spine';
  const frontTexture = realTextures[frontFace] ?? procedural[frontFace];
  const edgeTexture = realTextures.edge ?? procedural.pages;

  const over = (e: ThreeEvent<PointerEvent>) => {
    if (ghost) return;
    e.stopPropagation();
    setHovered(true);
  };
  const out = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
  };

  return (
    <group ref={group} onPointerOver={over} onPointerOut={out}>
      <RoundedBox args={[scaleX, height, scaleZ]} radius={0.012} smoothness={3} position={[0, height / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color={ghost ? '#A9E5D8' : palette.dark}
          roughness={0.74}
          transparent={ghost}
          opacity={ghost ? 0.6 : 1}
        />
      </RoundedBox>
      <mesh position={[0, height / 2, scaleZ / 2 + 0.004]} raycast={noRaycast}>
        <planeGeometry args={[scaleX * 0.92, height * 0.94]} />
        <meshBasicMaterial map={frontTexture} transparent={ghost} opacity={ghost ? 0.6 : 1} toneMapped={false} />
      </mesh>
      <mesh position={[scaleX / 2 + 0.003, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} raycast={noRaycast}>
        <planeGeometry args={[scaleZ * 0.8, height * 0.9]} />
        <meshBasicMaterial map={edgeTexture} transparent={ghost} opacity={ghost ? 0.6 : 1} toneMapped={false} />
      </mesh>
      {!ghost && (
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[scaleX * 1.4, scaleZ * 1.25]} />
          <meshBasicMaterial color="#4B3340" transparent opacity={0.1} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function PlantDecoration() {
  const group = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  useFrame(({ clock }) => {
    if (!group.current || reducedMotion) return;
    group.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.7) * 0.045;
  });

  return (
    <group position={[-0.76, 1.93, 0.04]}>
      <RoundedBox args={[0.2, 0.16, 0.18]} radius={0.035} position={[0, 0.08, 0]} castShadow>
        <meshStandardMaterial color="#C8785D" roughness={0.8} />
      </RoundedBox>
      <group ref={group} position={[0, 0.16, 0]}>
        {[
          { x: -0.07, y: 0.13, s: 0.09, r: 0.3 },
          { x: 0.06, y: 0.17, s: 0.1, r: -0.35 },
          { x: 0, y: 0.24, s: 0.085, r: 0.1 },
        ].map((leaf, i) => (
          <mesh key={i} position={[leaf.x, leaf.y, 0]} rotation={[0, 0, leaf.r]} scale={[leaf.s * 0.55, leaf.s, leaf.s * 0.4]} castShadow>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={i === 1 ? '#6BAE75' : '#5E9C68'} roughness={0.85} />
          </mesh>
        ))}
      </group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.09 - i * 0.005, -0.03 - i * 0.09, 0.02]} scale={[0.045, 0.07, 0.045]} castShadow>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#7FBE7E" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function CupDecoration() {
  return (
    <group position={[0.78, 1.93, 0.04]}>
      <mesh position={[0, 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.055, 0.14, 14]} />
        <meshStandardMaterial color="#FFF3E4" roughness={0.7} />
      </mesh>
      <mesh position={[0.075, 0.08, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.038, 0.012, 8, 14]} />
        <meshStandardMaterial color="#FFF3E4" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.056, 14]} />
        <meshStandardMaterial color="#8A5A3C" roughness={0.9} />
      </mesh>
    </group>
  );
}

type DemoSeed = Pick<LibraryBook, 'title' | 'author' | 'height_cm' | 'thickness_cm' | 'width_cm' | 'display_mode'>;

const DEMO_SEEDS: DemoSeed[] = [
  { title: 'El jardín secreto', author: 'A. Rural', height_cm: 22, thickness_cm: 4, width_cm: 15, display_mode: 'spine' },
  { title: 'Café y lluvia', author: 'M. Solís', height_cm: 20, thickness_cm: 3, width_cm: 14, display_mode: 'spine' },
  { title: 'Mapas de papel', author: 'L. Vega', height_cm: 24, thickness_cm: 5, width_cm: 16, display_mode: 'spine' },
  { title: 'Pequeñas rutinas', author: 'N. Díaz', height_cm: 19, thickness_cm: 2.8, width_cm: 13, display_mode: 'spine' },
  { title: 'La casa luminosa', author: 'R. Pérez', height_cm: 23, thickness_cm: 4.5, width_cm: 16, display_mode: 'cover' },
  { title: 'Notas de otoño', author: 'C. Ruiz', height_cm: 21, thickness_cm: 3.5, width_cm: 15, display_mode: 'spine' },
  { title: 'Cuentos de la luna', author: 'I. Costa', height_cm: 22, thickness_cm: 4, width_cm: 15, display_mode: 'spine' },
  { title: 'Taller de cerámica', author: 'P. Lema', height_cm: 25, thickness_cm: 6, width_cm: 18, display_mode: 'cover' },
  { title: 'Rutas y senderos', author: 'S. Araoz', height_cm: 20, thickness_cm: 3, width_cm: 14, display_mode: 'spine' },
  { title: 'El cuaderno azul', author: 'J. Ferrer', height_cm: 21, thickness_cm: 3.8, width_cm: 15, display_mode: 'spine' },
  { title: 'Sabores de casa', author: 'T. Molina', height_cm: 23, thickness_cm: 5, width_cm: 16, display_mode: 'cover' },
  { title: 'Astronomía suave', author: 'D. Luna', height_cm: 22, thickness_cm: 4.2, width_cm: 15, display_mode: 'spine' },
];

const DEMO_BOOKS: LibraryBook[] = DEMO_SEEDS.map((book, i) => ({
  ...emptyBook('demo'),
  ...book,
  id: `demo-libro-${i}`,
  shelf_position: i,
}));

export function LibraryShelfModel({ ghost = false, valid = true }: Props) {
  const realBooks = useLibraryStore((s) => s.books);
  const theme = useRoomStore((s) => s.lightTheme);
  const books = realBooks.length > 0 ? realBooks : DEMO_BOOKS;
  const visible = useMemo(() => books.slice(0, 12), [books]);

  const shelfColor = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#D9B48F';
  const darkColor = ghost ? (valid ? '#7BE7A1' : '#F07A7A') : '#B88A64';
  const panelColor = ghost ? (valid ? '#A9E5D8' : '#F3A6A6') : '#F6E7D5';

  const rows = useMemo(() => {
    const result = SHELF_TOPS.map(() => [] as Array<{ book: LibraryBook; x: number }>);
    const cursors = SHELF_TOPS.map(() => -0.88);
    visible.forEach((book) => {
      const size = dimensionsForScale(book);
      let shelf = result.findIndex((_, i) => cursors[i] + size + 0.02 < 0.88);
      if (shelf === -1) shelf = 0;
      result[shelf].push({ book, x: cursors[shelf] + size / 2 });
      cursors[shelf] += size + 0.028;
    });
    return result;
  }, [visible]);

  return (
    <group>
      {/* Patas cortas y redondeadas */}
      {[-0.88, 0.88].map((x) =>
        [-0.16, 0.16].map((z) => (
          <RoundedBox key={`${x}-${z}`} args={[0.12, 0.12, 0.12]} radius={0.035} position={[x, 0.02, z]} castShadow>
            <meshStandardMaterial color={darkColor} roughness={0.82} transparent={ghost} opacity={ghost ? 0.6 : 1} />
          </RoundedBox>
        )),
      )}

      {/* Estantes y laterales: una sola malla redondeada por pieza, sin costuras. */}
      {SHELF_CENTERS.map((y) => (
        <RoundedBox key={y} args={[2.0, 0.08, 0.52]} radius={0.03} position={[0, y, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={shelfColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
        </RoundedBox>
      ))}
      {[-0.98, 0.98].map((x) => (
        <RoundedBox key={x} args={[0.075, 1.68, 0.52]} radius={0.035} position={[x, 0.92, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={darkColor} roughness={0.8} transparent={ghost} opacity={ghost ? 0.6 : 1} />
        </RoundedBox>
      ))}
      <RoundedBox args={[1.92, 1.62, 0.028]} radius={0.02} position={[0, 0.93, -0.246]} receiveShadow>
        <meshStandardMaterial color={panelColor} roughness={0.92} transparent={ghost} opacity={ghost ? 0.5 : 1} />
      </RoundedBox>

      {/* Tapa y cornisa escalonada */}
      <RoundedBox args={[2.02, 0.07, 0.54]} radius={0.028} position={[0, 1.8, 0]} castShadow>
        <meshStandardMaterial color={shelfColor} roughness={0.78} transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </RoundedBox>
      <RoundedBox args={[2.12, 0.09, 0.58]} radius={0.04} position={[0, 1.87, 0]} castShadow>
        <meshStandardMaterial color={darkColor} roughness={0.76} transparent={ghost} opacity={ghost ? 0.6 : 1} />
      </RoundedBox>

      {!ghost && (
        <>
          {rows.map((row, shelfIndex) => (
            <group key={shelfIndex}>
              {row.map(({ book, x }) => (
                <group key={book.id} position={[x, SHELF_TOPS[shelfIndex] + 0.006, 0]}>
                  <BookBox book={book} />
                </group>
              ))}
              {row.length === 0 && (
                <group position={[-0.4, SHELF_TOPS[shelfIndex], 0]}>
                  {[0, 1, 2].map((i) => (
                    <RoundedBox key={i} args={[0.34, 0.045, 0.24]} radius={0.018} position={[0, 0.025 + i * 0.05, 0]} rotation={[0, i * 0.08, 0]} castShadow>
                      <meshStandardMaterial color={PALETTES[(i + 2) % PALETTES.length].main} roughness={0.82} />
                    </RoundedBox>
                  ))}
                </group>
              )}
            </group>
          ))}
          <PlantDecoration />
          <CupDecoration />
          <mesh position={[0, 1.745, 0.225]} raycast={noRaycast}>
            <boxGeometry args={[1.66, 0.018, 0.018]} />
            <meshBasicMaterial color="#FFD9A0" transparent opacity={theme === 'noche' ? 0.95 : 0.35} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 1.7, 0.3]} color="#FFD0A0" intensity={theme === 'noche' ? 0.7 : 0.08} distance={3.6} decay={2} />
        </>
      )}
    </group>
  );
}
