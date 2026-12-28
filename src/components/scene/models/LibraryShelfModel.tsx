import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { bookHalfWidth, useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { FACE_FIELDS, type BookFace, type LibraryBook } from '../../../data/library';
import {
  clampToZone,
  findBookZone,
  SHELF_STYLES,
  type BookZone,
  type BookshelfStyle,
} from '../../../data/bookshelfStyles';
import {
  createFallbackCoverTexture,
  createFallbackSpineTexture,
  footprintWidth,
  paletteFor,
  sizeFor,
} from '../../../lib/bookAppearance';
import { useReducedMotion } from '../../../lib/motion';
import { tintColor } from '../../../lib/variantColor';

type Props = {
  ghost?: boolean;
  valid?: boolean;
  colorVariant?: string;
  bookshelfColor?: string;
};

const BOOK_REST_GAP = 0.004;
const BOOK_Z = 0.05;
const LONG_PRESS_MS = 350;
const TAP_MAX_MS = 300;
const DRAG_SCALE = 1.05;
const noRaycast = () => null;

/** Captura el puntero en el sistema de eventos de R3F (no solo en el canvas DOM). */
function capturePointer(e: ThreeEvent<PointerEvent>) {
  (e.target as unknown as { setPointerCapture?: (id: number) => void } | null)?.setPointerCapture?.(e.pointerId);
}

function getFaceUrl(faceUrls: Record<string, string>, bookId: string, face: BookFace): string | null {
  return faceUrls[`${bookId}:${face}`] ?? null;
}

/** Posición física del libro en el nicho activo, apoyado sobre el tablero. */
function bookLayout(book: LibraryBook, style: BookshelfStyle) {
  const [, h] = sizeFor(book);
  const zone = findBookZone(style.id, book.shelf ?? 0, book.shelf_x ?? 0);
  const [w, , d] = sizeFor(book);
  const half = footprintWidth(book) / 2;
  return {
    zone,
    x: clampToZone(zone, Number.isFinite(book.shelf_x) ? (book.shelf_x as number) : (zone.minX + zone.maxX) / 2, half),
    y: zone.y + h / 2 + BOOK_REST_GAP,
    z: BOOK_Z,
    w, h, d,
  };
}

/** Colisión suave: el libro se detiene justo al tocar al vecino, sin huecos forzados. */
function clampDragX(
  books: LibraryBook[],
  style: BookshelfStyle,
  moving: LibraryBook,
  shelf: number,
  x: number,
): { zone: BookZone; x: number } {
  const zone = findBookZone(style.id, shelf, x);
  const half = bookHalfWidth(moving);
  let target = clampToZone(zone, x, half);
  const blockers = books
    .filter((other) => other.id !== moving.id && (other.shelf ?? 0) === zone.shelf)
    .map((other) => ({ x: other.shelf_x ?? 0, minDist: half + bookHalfWidth(other) + 0.006 }))
    .sort((a, b) => a.x - b.x);
  for (const b of blockers) {
    const low = b.x - b.minDist;
    const high = b.x + b.minDist;
    if (target >= low && target <= high) {
      target = Math.abs(target - low) <= Math.abs(target - high) ? low : high;
    }
  }
  return { zone, x: clampToZone(zone, target, half) };
}

function useFaceTextures(book: LibraryBook) {
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const [textures, setTextures] = useState<Partial<Record<BookFace, THREE.Texture>>>({});

  useEffect(() => {
    let cancelled = false;
    const entries = (Object.keys(FACE_FIELDS) as BookFace[])
      .map((face) => [face, getFaceUrl(faceUrls, book.id, face)] as const)
      .filter(([, url]) => !!url) as [BookFace, string][];

    if (entries.length === 0) {
      setTextures((prev) => {
        if (!Object.keys(prev).length) return prev;
        Object.values(prev).forEach((t) => t?.dispose());
        return {};
      });
      return;
    }

    const loader = new THREE.TextureLoader();
    Promise.all(
      entries.map(async ([face, url]) => {
        const tex = await loader.loadAsync(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return [face, tex] as const;
      }),
    ).then((loaded) => {
      if (cancelled) { loaded.forEach(([, t]) => t.dispose()); return; }
      setTextures((prev) => {
        Object.values(prev).forEach((t) => t?.dispose());
        const next: Partial<Record<BookFace, THREE.Texture>> = {};
        for (const [face, tex] of loaded) next[face] = tex;
        return next;
      });
    }).catch((err) => {
      console.error('[biblioteca] No se pudieron cargar las texturas del libro:', err);
    });

    return () => { cancelled = true; };
  }, [book.id, book.cover_path, book.spine_path, book.back_cover_path, book.edge_path, book.top_path, book.bottom_path, faceUrls]);

  useEffect(() => () => { Object.values(textures).forEach((t) => t?.dispose()); }, []);
  return textures;
}

function BookMesh({
  book,
  style,
  selected,
  ghost,
  valid,
  interactive,
  dragging,
  dragOffset,
  hovered,
  onHover,
  onClickBook,
  onDragStart,
}: {
  book: LibraryBook;
  style: BookshelfStyle;
  selected?: boolean;
  ghost?: boolean;
  valid?: boolean;
  interactive: boolean;
  dragging: boolean;
  dragOffset: [number, number, number, number] | null;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onClickBook: (book: LibraryBook) => void;
  onDragStart: (book: LibraryBook, e: ThreeEvent<PointerEvent>) => void;
}) {
  const textures = useFaceTextures(book);
  const reducedMotion = useReducedMotion();
  const group = useRef<THREE.Group>(null);
  const layout = useMemo(() => bookLayout(book, style), [book, style]);
  const [w, h, d] = sizeFor(book);
  const palette = paletteFor(book);
  const showCover = book.display_mode === 'cover';
  const longPressRef = useRef<number | null>(null);
  const downRef = useRef<{ x: number; y: number; id: number; time: number } | null>(null);
  const movedRef = useRef(false);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const targetX = layout.x + (dragOffset ? dragOffset[0] : 0);
    const targetY = layout.y + (dragOffset ? dragOffset[1] : 0);
    const targetZ = layout.z + (dragOffset ? dragOffset[2] : 0) + (hovered && interactive && !dragging ? 0.018 : 0);
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * (dragging ? 22 : 14));
    g.position.x += (targetX - g.position.x) * k;
    g.position.y += (targetY - g.position.y) * k;
    g.position.z += (targetZ - g.position.z) * k;
    const tilt = THREE.MathUtils.degToRad(dragging ? (dragOffset?.[3] ?? 0) : (book.tilt_deg ?? 0));
    g.rotation.z += (tilt - g.rotation.z) * k;
    const s = dragging ? DRAG_SCALE : 1;
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, s, 14, delta));
  });

  const fallbackCover = useMemo(
    () => createFallbackCoverTexture(book, palette),
    [book.title, book.author, palette],
  );
  const fallbackSpine = useMemo(
    () => createFallbackSpineTexture(book, palette),
    [book.title, palette],
  );

  useEffect(() => () => { fallbackCover.dispose(); fallbackSpine.dispose(); }, [fallbackCover, fallbackSpine]);

  const coverMat = textures.cover ?? fallbackCover;
  const spineMat = textures.spine ?? fallbackSpine;
  const backMat = textures.back_cover ?? coverMat;
  const edgeMat = textures.edge ?? null;
  const topMat = textures.top ?? null;
  const bottomMat = textures.bottom ?? null;
  const materialColor = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : palette.dark;
  const baseColor = ghost ? (valid ? '#E9F7E9' : '#F8E7E7') : '#EFE3D1';

  const clearLongPress = () => { if (longPressRef.current) { window.clearTimeout(longPressRef.current); longPressRef.current = null; } };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || ghost) return;
    e.stopPropagation();
    downRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, time: performance.now() };
    movedRef.current = false;
    clearLongPress();
    longPressRef.current = window.setTimeout(() => {
      if (!downRef.current || movedRef.current) return;
      try { navigator.vibrate?.(18); } catch { /* noop */ }
      onDragStart(book, e);
      clearLongPress();
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!downRef.current || downRef.current.id !== e.pointerId) return;
    const dx = e.clientX - downRef.current.x;
    const dy = e.clientY - downRef.current.y;
    if (Math.hypot(dx, dy) > 8) { movedRef.current = true; clearLongPress(); }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || ghost) return;
    if (!downRef.current || downRef.current.id !== e.pointerId) return;
    const elapsed = performance.now() - downRef.current.time;
    const wasMoved = movedRef.current;
    clearLongPress();
    downRef.current = null;
    if (!wasMoved && elapsed < TAP_MAX_MS && !dragging) {
      e.stopPropagation();
      onClickBook(book);
    }
  };

  // Caja física: en lomo el frente (+Z) muestra el título vertical; en tapa gira 90° y
  // la tapa ancha (+Z) queda al frente con el lomo en el borde izquierdo (-X).
  const args: [number, number, number] = showCover ? [d, h, w] : [w, h, d];
  const negativeX = showCover ? spineMat : edgeMat ?? coverMat;
  const positiveX = showCover ? edgeMat ?? coverMat : edgeMat ?? coverMat;
  const front = showCover ? coverMat : spineMat;

  return (
    <group
      ref={group}
      position={[layout.x, layout.y, layout.z]}
      onPointerOver={(e) => { if (!interactive) return; e.stopPropagation(); onHover(book.id); }}
      onPointerOut={(e) => { e.stopPropagation(); onHover(null); }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { clearLongPress(); downRef.current = null; }}
      onDoubleClick={(e) => { if (interactive) e.stopPropagation(); }}
    >
      <mesh>
        <boxGeometry args={args} />
        <meshStandardMaterial attach="material-0" color={materialColor} roughness={0.78} metalness={0.04} map={negativeX} />
        <meshStandardMaterial attach="material-1" color={materialColor} roughness={0.78} metalness={0.04} map={positiveX} />
        <meshStandardMaterial attach="material-2" color={baseColor} roughness={0.9} map={topMat ?? undefined} />
        <meshStandardMaterial attach="material-3" color={baseColor} roughness={0.9} map={bottomMat ?? undefined} />
        <meshStandardMaterial attach="material-4" color={materialColor} roughness={0.78} metalness={0.04} map={front} />
        <meshStandardMaterial attach="material-5" color={materialColor} roughness={0.78} metalness={0.04} map={backMat} />
      </mesh>
      {(selected || hovered || dragging) && (
        <mesh raycast={noRaycast} position={[0, 0, 0]}>
          <boxGeometry args={[args[0] + 0.016, h + 0.016, args[2] + 0.016]} />
          <meshBasicMaterial color={dragging ? '#9FE7D8' : '#FFE7A8'} transparent opacity={dragging ? 0.2 : 0.1} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function ShelfFrame({
  style,
  ghost,
  valid,
  color,
  night,
}: {
  style: BookshelfStyle;
  ghost?: boolean;
  valid?: boolean;
  color?: string;
  night?: boolean;
}) {
  const variant = style.colorVariants.find((v) => v.id === color) ?? style.colorVariants[0];
  const baseWood = ghost ? '#B8875E' : (variant?.tint ?? '#B8875E');
  const wood = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : tintColor(baseWood, null);
  const woodDark = ghost ? (valid ? '#C5E6C5' : '#E6BDBD') : `#${new THREE.Color(baseWood).multiplyScalar(0.86).getHexString()}`;
  const inner = ghost ? (valid ? '#E9F7E9' : '#F8E7E7') : `#${new THREE.Color(baseWood).lerp(new THREE.Color('#FFF8EE'), 0.34).getHexString()}`;
  // Respaldo profundo (#82593B en Roble natural) para contraste cálido detrás de los lomos.
  const classicBack = `#${new THREE.Color(baseWood).multiplyScalar(0.72).getHexString()}`;
  const metal = style.id === 'ladder';
  const frameColor = metal ? (color === 'dorado' ? '#C9A45C' : '#4A4A50') : wood;
  const frameDark = metal ? (color === 'dorado' ? '#A38042' : '#33343A') : woodDark;
  const halfW = style.innerWidth / 2 + 0.07;
  const topY = style.shelvesY[style.shelvesY.length - 1] + style.shelfClearance + 0.06;
  const height = topY + 0.04;
  const boardThickness = 0.05;

  const boards = style.levels.map((level, i) => {
    const width = level.segments[level.segments.length - 1].maxX - level.segments[0].minX + 0.1;
    const y = level.y - boardThickness / 2;
    return (
      <RoundedBox key={`board-${i}`} args={[width, boardThickness, style.innerDepth + 0.14]} radius={0.012} smoothness={4} position={[0, y, 0.01]}>
        <meshStandardMaterial color={metal ? wood : frameColor} roughness={metal ? 0.42 : 0.74} metalness={metal ? 0.55 : 0.04} />
      </RoundedBox>
    );
  });

  const leds = style.levels.slice(0, -1).map((level, i) => (
    <group key={`led-${i}`} position={[0, level.y + level.clearance - 0.08, 0.14]} raycast={noRaycast}>
      <mesh position={[0, -0.004, 0]}>
        <boxGeometry args={[style.innerWidth, 0.008, 0.012]} />
        <meshBasicMaterial color="#FFD3A1" transparent opacity={0.85} />
      </mesh>
      <pointLight color="#FFD3A1" intensity={style.id === 'classic' ? 0.7 : 1.1} distance={1.7} decay={2} position={[0, -0.07, 0.08]} />
    </group>
  ));

  return (
    <group>
      {/* Respaldo enrasado contra la pared. */}
      {style.id !== 'ladder' && (
        <RoundedBox args={[style.innerWidth + 0.14, height - 0.08, 0.12]} radius={0.02} smoothness={4} position={[0, height / 2, -style.innerDepth / 2 - 0.04]}>
          <meshStandardMaterial color={style.id === 'classic' ? classicBack : inner} roughness={0.88} />
        </RoundedBox>
      )}

      {style.id === 'classic' && (
        <>
          {/* Cornisa superior escalonada con leve vuelo al frente y costados. */}
          <RoundedBox args={[halfW * 2 + 0.04, 0.035, style.innerDepth + 0.16]} radius={0.012} smoothness={4} position={[0, topY - 0.02, 0.01]}>
            <meshStandardMaterial color={woodDark} roughness={0.74} />
          </RoundedBox>
          <RoundedBox args={[halfW * 2 + 0.12, 0.055, style.innerDepth + 0.24]} radius={0.016} smoothness={4} position={[0, topY + 0.028, 0.01]}>
            <meshStandardMaterial color={wood} roughness={0.72} />
          </RoundedBox>
          <RoundedBox args={[halfW * 2 + 0.18, 0.04, style.innerDepth + 0.3]} radius={0.014} smoothness={4} position={[0, topY + 0.075, 0.01]}>
            <meshStandardMaterial color={woodDark} roughness={0.7} />
          </RoundedBox>

          {/* Pilastras laterales verticales con bisel frontal leve. */}
          {[-halfW, halfW].map((x) => (
            <group key={x}>
              <RoundedBox args={[0.09, height - 0.06, style.innerDepth + 0.16]} radius={0.016} smoothness={4} position={[x, height / 2 + 0.03, 0.01]}>
                <meshStandardMaterial color={woodDark} roughness={0.74} />
              </RoundedBox>
              <RoundedBox args={[0.028, height - 0.24, 0.022]} radius={0.008} smoothness={3} position={[x - Math.sign(x) * 0.018, height / 2, style.innerDepth / 2 + 0.1]}>
                <meshStandardMaterial color={inner} roughness={0.76} />
              </RoundedBox>
            </group>
          ))}

          {/* Zócalo inferior firme, apoyado sobre la madera del piso. */}
          <RoundedBox args={[halfW * 2 + 0.1, 0.06, style.innerDepth + 0.24]} radius={0.014} smoothness={4} position={[0, 0.03, 0.01]}>
            <meshStandardMaterial color={woodDark} roughness={0.76} />
          </RoundedBox>
          <RoundedBox args={[halfW * 2 + 0.06, 0.09, style.innerDepth + 0.18]} radius={0.012} smoothness={4} position={[0, 0.105, 0.01]}>
            <meshStandardMaterial color={wood} roughness={0.76} />
          </RoundedBox>
        </>
      )}

      {style.id === 'arched' && (
        <>
          {/* Arco superior en crema/roble claro con laterales finos y patas estilizadas. */}
          <mesh position={[0, topY - 0.42, 0.02]} rotation={[0, 0, 0]}>
            <torusGeometry args={[halfW - 0.02, 0.055, 12, 40, Math.PI]} />
            <meshStandardMaterial color={frameColor} roughness={0.72} />
          </mesh>
          {[-halfW + 0.02, halfW - 0.02].map((x) => (
            <group key={x}>
              <RoundedBox args={[0.06, topY - 0.4, style.innerDepth + 0.12]} radius={0.015} smoothness={4} position={[x, (topY - 0.4) / 2, 0]}>
                <meshStandardMaterial color={frameColor} roughness={0.72} />
              </RoundedBox>
              <mesh position={[x, 0.08, 0]}>
                <cylinderGeometry args={[0.028, 0.036, 0.16, 12]} />
                <meshStandardMaterial color={frameDark} roughness={0.7} />
              </mesh>
            </group>
          ))}
          <RoundedBox args={[style.innerWidth + 0.1, 0.06, style.innerDepth + 0.14]} radius={0.015} smoothness={4} position={[0, 0.02, 0]}>
            <meshStandardMaterial color={frameDark} roughness={0.74} />
          </RoundedBox>
        </>
      )}

      {style.id === 'ladder' && (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * (halfW - 0.06), height / 2, -0.06]} rotation={[0.16, 0, 0]}>
                <boxGeometry args={[0.045, height, 0.045]} />
                <meshStandardMaterial color={frameDark} metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[side * (halfW - 0.06), height / 2, 0.16]} rotation={[-0.16, 0, 0]}>
                <boxGeometry args={[0.045, height, 0.045]} />
                <meshStandardMaterial color={frameColor} metalness={0.6} roughness={0.4} />
              </mesh>
            </group>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`brace-${side}`} position={[side * (halfW - 0.06), 0.4, 0.05]}>
              <boxGeometry args={[0.03, 0.03, 0.4]} />
              <meshStandardMaterial color={frameDark} metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {style.id === 'low_credenza' && (
        <>
          <RoundedBox args={[halfW * 2 + 0.04, 0.07, style.innerDepth + 0.2]} radius={0.02} smoothness={4} position={[0, topY, 0]}>
            <meshStandardMaterial color={woodDark} roughness={0.72} />
          </RoundedBox>
          {[-halfW, halfW].map((x) => (
            <RoundedBox key={x} args={[0.07, height, style.innerDepth + 0.14]} radius={0.015} smoothness={4} position={[x, height / 2, 0]}>
              <meshStandardMaterial color={frameColor} roughness={0.72} />
            </RoundedBox>
          ))}
          {[[-halfW + 0.1, -0.16], [halfW - 0.1, -0.16], [-halfW + 0.1, 0.16], [halfW - 0.1, 0.16]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.05, z]} rotation={[z > 0 ? -0.08 : 0.08, 0, 0]}>
              <cylinderGeometry args={[0.026, 0.038, 0.22, 12]} />
              <meshStandardMaterial color={frameDark} roughness={0.7} />
            </mesh>
          ))}
        </>
      )}

      {style.id === 'modular_cubes' && (
        <>
          <RoundedBox args={[halfW * 2 + 0.04, 0.06, style.innerDepth + 0.16]} radius={0.015} smoothness={4} position={[0, topY, 0]}>
            <meshStandardMaterial color={woodDark} roughness={0.74} />
          </RoundedBox>
          {[-halfW, halfW].map((x) => (
            <RoundedBox key={x} args={[0.07, height, style.innerDepth + 0.14]} radius={0.015} smoothness={4} position={[x, height / 2, 0]}>
              <meshStandardMaterial color={frameDark} roughness={0.74} />
            </RoundedBox>
          ))}
          {style.levels.flatMap((level, row) =>
            level.segments.slice(1).map((seg, i) => (
              <RoundedBox
                key={`div-${row}-${i}`}
                args={[0.04, level.clearance + boardThickness, style.innerDepth + 0.08]}
                radius={0.01}
                smoothness={3}
                position={[(level.segments[i].maxX + seg.minX) / 2, level.y + level.clearance / 2, 0]}
               
               
              >
                <meshStandardMaterial color={frameColor} roughness={0.74} />
              </RoundedBox>
            )),
          )}
          <RoundedBox args={[style.innerWidth + 0.14, 0.1, style.innerDepth + 0.16]} radius={0.015} smoothness={4} position={[0, 0.06, 0]}>
            <meshStandardMaterial color={frameDark} roughness={0.76} />
          </RoundedBox>
        </>
      )}

      {boards}
      {night && !ghost && leds}
    </group>
  );
}

/** Sombra de contacto ovalada y difusa bajo la huella de la biblioteca (sin shadow map). */
function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.save();
    ctx.translate(128, 64);
    ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 124);
    g.addColorStop(0, 'rgba(70,45,32,0.20)');
    g.addColorStop(0.55, 'rgba(70,45,32,0.12)');
    g.addColorStop(1, 'rgba(70,45,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Decoración cozy sobre la cornisa: fuera del área de libros y sin interceptar punteros. */
function CorniceDecor({ style, night }: { style: BookshelfStyle; night: boolean }) {
  const halfW = style.innerWidth / 2 + 0.07;
  const topY = style.shelvesY[style.shelvesY.length - 1] + style.shelfClearance + 0.06;
  const y = topY + 0.095;
  return (
    <group>
      <group position={[-halfW + 0.12, y, 0.08]}>
        <mesh raycast={noRaycast}>
          <cylinderGeometry args={[0.055, 0.042, 0.08, 12]} />
          <meshStandardMaterial color="#C87F62" roughness={0.82} />
        </mesh>
        {[[-0.03, 0.06, 0], [0.03, 0.07, 0.02], [0, 0.085, -0.025]].map(([x, dy, z], i) => (
          <mesh key={i} position={[x, dy, z]} raycast={noRaycast}>
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshStandardMaterial color={i % 2 ? '#7FAE7A' : '#94BE86'} roughness={0.86} />
          </mesh>
        ))}
        {[0, 1].map((i) => (
          <mesh key={i} position={[-0.11 - i * 0.02, -0.04 - i * 0.12, 0.02]} raycast={noRaycast}>
            <sphereGeometry args={[0.028 - i * 0.006, 8, 8]} />
            <meshStandardMaterial color="#88B582" roughness={0.86} />
          </mesh>
        ))}
      </group>
      <group position={[halfW - 0.16, y, 0.08]}>
        <mesh position={[0, 0.015, 0]} raycast={noRaycast}>
          <cylinderGeometry args={[0.05, 0.06, 0.03, 12]} />
          <meshStandardMaterial color="#A3724B" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.09, 0]} raycast={noRaycast}>
          <cylinderGeometry args={[0.042, 0.07, 0.12, 14, 1, true]} />
          <meshStandardMaterial color={night ? '#FFE0B0' : '#F6E6D2'} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.055, 0]} raycast={noRaycast}>
          <sphereGeometry args={[0.02, 8, 8]} />
          <meshBasicMaterial color={night ? '#FFD49A' : '#FFF3DE'} toneMapped={false} />
        </mesh>
        {night && <pointLight color="#FFD09A" intensity={0.32} distance={1.5} decay={2} position={[0, 0.05, 0.04]} />}
      </group>
    </group>
  );
}

type DragTarget = { shelf: number; x: number; tilt: number };

export function LibraryShelfModel({ ghost = false, valid = true, colorVariant, bookshelfColor }: Props) {
  const books = useLibraryStore((s) => s.books);
  const styleId = useLibraryStore((s) => s.bookshelfStyle);
  const storeColor = useLibraryStore((s) => s.bookshelfColor);
  const moveBookToX = useLibraryStore((s) => s.moveBookToX);
  const createBookAt = useLibraryStore((s) => s.createBookAt);
  const focusMode = useRoomStore((s) => s.focusMode);
  const night = useRoomStore((s) => s.lightTheme) === 'noche';
  const camera = useThree((s) => s.camera);
  const raycaster = useThree((s) => s.raycaster);
  const gl = useThree((s) => s.gl);
  const style = SHELF_STYLES[styleId];
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<[number, number, number, number] | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const planeHit = useMemo(() => new THREE.Vector3(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const dragStartWorld = useRef<THREE.Vector3 | null>(null);
  const lastDeltaX = useRef(0);
  const contactShadow = useMemo(makeContactShadowTexture, []);

  useEffect(() => () => contactShadow.dispose(), [contactShadow]);

  useEffect(() => {
    if (focusMode !== 'biblioteca') { setHoveredId(null); setDraggingId(null); setDragOffset(null); setDragTarget(null); }
  }, [focusMode]);

  const beginDrag = (book: LibraryBook, e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current) return;
    e.stopPropagation();
    capturePointer(e);
    const moving = books.find((b) => b.id === book.id) ?? book;
    const layout = bookLayout(moving, style);
    setDraggingId(book.id);
    window.dispatchEvent(new CustomEvent('book-dragging', { detail: true }));
    const world = new THREE.Vector3();
    groupRef.current.getWorldPosition(world);
    const quat = groupRef.current.getWorldQuaternion(new THREE.Quaternion());
    const shelfFrontWorld = world.clone().add(new THREE.Vector3(0, 0, 0.22).applyQuaternion(quat));
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    dragPlane.setFromNormalAndCoplanarPoint(normal, shelfFrontWorld);
    raycaster.setFromCamera(e.pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, planeHit);
    dragStartWorld.current = planeHit.clone();
    lastDeltaX.current = 0;
    setDragOffset([0, 0, 0.14, 0]);
    setDragTarget({ shelf: layout.zone.shelf, x: layout.x, tilt: 0 });
  };

  // Escuchamos pointermove a nivel de ventana: mouse y touch siguen al libro aunque
  // el dedo o cursor salga del estante o del canvas durante el arrastre.
  const handleDragMove = useCallback((clientX: number, clientY: number) => {
    if (!draggingId || !dragStartWorld.current || !groupRef.current) return;
    const rect = gl.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(dragPlane, planeHit)) return;
    const deltaWorld = planeHit.clone().sub(dragStartWorld.current);
    const inv = groupRef.current.getWorldQuaternion(new THREE.Quaternion()).invert();
    deltaWorld.applyQuaternion(inv);
    const moving = books.find((b) => b.id === draggingId);
    if (!moving) return;
    const layout = bookLayout(moving, style);
    const [, h] = sizeFor(moving);
    const desiredX = layout.x + deltaWorld.x;
    const desiredY = layout.y + deltaWorld.y;
    // Fila más cercana según la altura del centro del libro sobre cada tablero.
    let shelf = style.levels[0].shelf;
    let best = Infinity;
    for (const level of style.levels) {
      const restY = level.y + h / 2 + BOOK_REST_GAP;
      const d = Math.abs(desiredY - restY);
      if (d < best) { best = d; shelf = level.shelf; }
    }
    const { zone, x } = clampDragX(books, style, moving, shelf, desiredX);
    const velocity = deltaWorld.x - lastDeltaX.current;
    lastDeltaX.current = deltaWorld.x;
    const tilt = THREE.MathUtils.clamp(velocity * 18, -8, 8);
    const level = style.levels.find((l) => l.shelf === zone.shelf) ?? style.levels[0];
    const restY = level.y + h / 2 + BOOK_REST_GAP;
    setDragOffset([x - layout.x, restY - layout.y, 0.14, tilt]);
    setDragTarget({ shelf: zone.shelf, x, tilt });
  }, [draggingId, books, style, gl, ndc, raycaster, camera, dragPlane, planeHit]);

  const finishDrag = async (cancelled = false) => {
    const bookId = draggingId;
    const target = dragTarget;
    setDraggingId(null);
    setDragOffset(null);
    setDragTarget(null);
    dragStartWorld.current = null;
    window.dispatchEvent(new CustomEvent('book-dragging', { detail: false }));
    if (cancelled || !bookId || !target) return;
    await moveBookToX(bookId, target.shelf, target.x, target.tilt);
  };

  // El puntero puede soltarse fuera del libro o del canvas: cerrar siempre el arrastre.
  const finishRef = useRef(finishDrag);
  finishRef.current = finishDrag;
  useEffect(() => {
    if (!draggingId) return;
    const onMove = (e: PointerEvent) => handleDragMove(e.clientX, e.clientY);
    const onUp = () => { void finishRef.current(false); };
    const onCancel = () => { void finishRef.current(true); };
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.touchAction = 'none';
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      document.body.style.touchAction = prevTouchAction;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [draggingId, handleDragMove]);

  const onDoubleClickZone = async (e: ThreeEvent<MouseEvent>, zone: BookZone) => {
    if (ghost || focusMode !== 'biblioteca') return;
    e.stopPropagation();
    const localX = e.point.x;
    const x = clampToZone(zone, localX, 0.06);
    const created = await createBookAt(zone.shelf, x);
    window.dispatchEvent(new CustomEvent('open-book', { detail: { bookId: created.id } }));
  };

  return (
    <group
      ref={groupRef}
      position={[0, 0, -0.04]}
    >
      <ShelfFrame
        style={style}
        ghost={ghost}
        valid={valid}
        color={bookshelfColor ?? colorVariant ?? storeColor}
        night={night && !ghost}
      />

      {/* Sombra de contacto plana, apenas sobre el piso y dentro de la huella del mueble. */}
      {!ghost && (
        <mesh position={[0, 0.003, 0.04]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <planeGeometry args={[1.95, 0.88]} />
          <meshBasicMaterial map={contactShadow} transparent depthWrite={false} />
        </mesh>
      )}

      {!ghost && style.id === 'classic' && <CorniceDecor style={style} night={night} />}

      {/* Zonas interactivas invisibles: doble clic en espacio libre para agregar un libro. */}
      {!ghost && focusMode === 'biblioteca' && style.levels.map((level, row) =>
        level.segments.map((seg, col) => (
          <mesh
            key={`zone-${row}-${col}`}
            position={[(seg.minX + seg.maxX) / 2, level.y + level.clearance / 2, 0.02]}
            onDoubleClick={(e) => void onDoubleClickZone(e, {
              shelf: level.shelf,
              segment: col,
              y: level.y,
              clearance: level.clearance,
              minX: seg.minX,
              maxX: seg.maxX,
            })}
          >
            <planeGeometry args={[seg.maxX - seg.minX, level.clearance]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        )),
      )}

      {/* Feedback visual del destino (estante + posición horizontal) mientras se arrastra. */}
      {!ghost && dragTarget && (() => {
        const level = style.levels.find((l) => l.shelf === dragTarget.shelf);
        const draggingBook = books.find((b) => b.id === draggingId);
        if (!level || !draggingBook) return null;
        const [, h] = sizeFor(draggingBook);
        return (
          <mesh raycast={noRaycast} position={[dragTarget.x, level.y + h / 2 + BOOK_REST_GAP, 0.07]}>
            <boxGeometry args={[bookHalfWidth(draggingBook) * 2 + 0.02, h + 0.02, 0.012]} />
            <meshBasicMaterial color="#9FE7D8" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        );
      })()}

      {books.map((book) => (
        <BookMesh
          key={book.id}
          book={book}
          style={style}
          ghost={ghost}
          valid={valid}
          interactive={!ghost && focusMode === 'biblioteca'}
          dragging={draggingId === book.id}
          dragOffset={draggingId === book.id ? dragOffset : null}
          hovered={hoveredId === book.id}
          onHover={setHoveredId}
          onClickBook={(b) => window.dispatchEvent(new CustomEvent('open-book', { detail: { bookId: b.id } }))}
          onDragStart={beginDrag}
        />
      ))}
    </group>
  );
}
