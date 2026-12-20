const fs=require('fs');
const s = `import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore, BOOKS_PER_SHELF, SHELF_COUNT, positionFromSlot, slotFromPosition } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { DEMO_BOOKS, FACE_FIELDS, type BookFace, type LibraryBook } from '../../../data/library';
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

const SHELF_CENTERS_Y = [0.42, 1.02];
const SHELF_DEPTH = 0.38;
const SHELF_WIDTH = 1.62;
const BOOK_H = 0.56;
const BOOK_D = 0.3;
const SLOT_W = SHELF_WIDTH / BOOKS_PER_SHELF;
const SHELF_START_X = -SHELF_WIDTH / 2 + SLOT_W / 2;

const noRaycast = () => {};
const raycastMesh = new THREE.Mesh();

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

function paletteFor(book: LibraryBook): Palette {
  return PALETTES[hash(book.id || book.title) % PALETTES.length];
}

function sizeFor(book: LibraryBook): [number, number, number] {
  const h = (book.height_cm ? book.height_cm / 35 : 0.95) * BOOK_H;
  const w = (book.thickness_cm ? book.thickness_cm / 8 : 0.2) * 0.34;
  const d = (book.width_cm ? book.width_cm / 24 : 0.9) * BOOK_D;
  return [THREE.MathUtils.clamp(w, 0.08, 0.18), THREE.MathUtils.clamp(h, 0.42, 0.62), THREE.MathUtils.clamp(d, 0.2, 0.34)];
}

function getFaceUrl(faceUrls: Record<string, string>, bookId: string, face: BookFace): string | null {
  return faceUrls[\`\${bookId}:\${face}\`] ?? null;
}

function bookLayout(book: LibraryBook, displayIndex: number) {
  const slot = slotFromPosition(book.shelf_position);
  const [w, h] = sizeFor(book);
  return { slot, x: SHELF_START_X + slot.index * SLOT_W, y: SHELF_CENTERS_Y[slot.shelf] + h / 2 + 0.01, z: 0.05, w, h, displayIndex };
}

function slotPosition(shelf: number, index: number) {
  return { x: SHELF_START_X + index * SLOT_W, y: SHELF_CENTERS_Y[shelf] + BOOK_H / 2 + 0.01, z: 0.05 };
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
    }).catch(() => { /* keep fallbacks */ });

    return () => { cancelled = true; };
  }, [book.id, book.cover_path, book.spine_path, book.back_cover_path, book.edge_path, book.top_path, book.bottom_path, faceUrls]);

  useEffect(() => () => { Object.values(textures).forEach((t) => t?.dispose()); }, []);
  return textures;
}

function BookMesh({
  book,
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
  selected: boolean;
  ghost?: boolean;
  valid?: boolean;
  interactive: boolean;
  dragging: boolean;
  dragOffset: [number, number, number] | null;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onClickBook: (book: LibraryBook) => void;
  onDragStart: (book: LibraryBook, e: ThreeEvent<PointerEvent>) => void;
}) {
  const textures = useFaceTextures(book);
  const reducedMotion = useReducedMotion();
  const group = useRef<THREE.Group>(null);
  const layout = useMemo(() => bookLayout(book, 0), [book]);
  const [w, h, d] = sizeFor(book);
  const palette = paletteFor(book);
  const showCover = book.display_mode === 'cover';
  const longPressRef = useRef<number | null>(null);
  const downRef = useRef<{ x: number; y: number; id: number; time: number } | null>(null);
  const movedRef = useRef(false);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const baseX = layout.x + (dragOffset ? dragOffset[0] : 0);
    const baseY = layout.y + (dragOffset ? dragOffset[1] : 0);
    const baseZ = layout.z + (dragOffset ? dragOffset[2] : 0);
    const hoverSlide = !dragging && hovered && interactive ? 0.12 : 0;
    const lift = dragging ? 0.12 : 0;
    const targetX = baseX;
    const targetY = baseY + lift;
    const targetZ = baseZ + hoverSlide + (dragging ? 0.16 : 0);
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * (dragging ? 18 : 10));
    g.position.x += (targetX - g.position.x) * k;
    g.position.y += (targetY - g.position.y) * k;
    g.position.z += (targetZ - g.position.z) * k;
    const s = dragging ? 1.06 : (hovered && interactive ? 1.02 : 1);
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, s, 12, delta));
  });

  const fallbackCover = useMemo(() => {
    return makeTexture((ctx, canvas) => {
      roundedRect(ctx, 0, 0, canvas.width, canvas.height, 40);
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, palette.main);
      grad.addColorStop(1, palette.dark);
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 6;
      ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 56px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const words = (book.title || 'Libro').split(/\s+/); const lines: string[] = []; let line = '';
      for (const word of words) {
        const test = line ? \`\${line} \${word}\` : word;
        if (ctx.measureText(test).width > canvas.width - 130 && line) { lines.push(line); line = word; } else line = test;
      }
      if (line) lines.push(line);
      lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 64, 110 + i * 72));
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.font = '28px Georgia, serif';
      ctx.fillText((book.author || 'Autor').slice(0, 28), 64, canvas.height - 120);
    }, 512, 768);
  }, [book.author, book.title, palette]);

  const fallbackSpine = useMemo(() => {
    return makeTexture((ctx, canvas) => {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, palette.dark); grad.addColorStop(1, palette.main);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = palette.accent; ctx.fillRect(18, 42, canvas.width - 36, 14); ctx.fillRect(18, canvas.height - 56, canvas.width - 36, 14);
      ctx.save(); ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = palette.text; ctx.font = 'bold 38px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((book.title || 'Libro').slice(0, 26), 0, 0);
      ctx.restore();
    }, 128, 768);
  }, [book.title, palette]);

  useEffect(() => () => { fallbackCover.dispose(); fallbackSpine.dispose(); }, [fallbackCover, fallbackSpine]);

  const coverMat = textures.cover ?? fallbackCover;
  const spineMat = textures.spine ?? fallbackSpine;
  const backMat = textures.back_cover ?? coverMat;
  const edgeMat = textures.edge ?? null;
  const topMat = textures.top ?? null;
  const bottomMat = textures.bottom ?? null;
  const materialColor = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : palette.dark;
  const baseColor = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#EFE3D1';

  const clearLongPress = () => { if (longPressRef.current) { window.clearTimeout(longPressRef.current); longPressRef.current = null; } };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || ghost) return;
    e.stopPropagation();
    (e.target as HTMLElement | undefined);
    downRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, time: performance.now() };
    movedRef.current = false;
    clearLongPress();
    longPressRef.current = window.setTimeout(() => {
      if (!downRef.current || movedRef.current) return;
      try { navigator.vibrate?.(18); } catch { /* noop */ }
      onDragStart(book, e);
      clearLongPress();
    }, 350);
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
    if (!wasMoved && elapsed < 320 && !dragging) {
      e.stopPropagation();
      onClickBook(book);
    }
  };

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
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial attach="material-0" color={materialColor} roughness={0.78} metalness={0.04} map={showCover ? backMat : spineMat} />
        <meshStandardMaterial attach="material-1" color={materialColor} roughness={0.78} metalness={0.04} map={showCover ? coverMat : edgeMat ?? undefined} />
        <meshStandardMaterial attach="material-2" color={baseColor} roughness={0.9} map={topMat ?? undefined} />
        <meshStandardMaterial attach="material-3" color={baseColor} roughness={0.9} map={bottomMat ?? undefined} />
        <meshStandardMaterial attach="material-4" color={materialColor} roughness={0.78} metalness={0.04} map={showCover ? spineMat : coverMat} />
        <meshStandardMaterial attach="material-5" color={materialColor} roughness={0.78} metalness={0.04} map={showCover ? edgeMat ?? spineMat : backMat} />
      </mesh>
      {(selected || hovered || dragging) && (
        <mesh raycast={noRaycast} position={[0, 0, 0]}>
          <boxGeometry args={[w + 0.02, h + 0.02, d + 0.02]} />
          <meshBasicMaterial color={dragging ? '#9FE7D8' : '#FFE7A8'} transparent opacity={dragging ? 0.22 : 0.12} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function ShelfFrame({ ghost, valid }: { ghost?: boolean; valid?: boolean }) {
  const wood = ghost ? (valid ? '#D8F2D8' : '#F2CFCF') : '#C79F80';
  const woodDark = ghost ? (valid ? '#C5E6C5' : '#E6BDBD') : '#A97858';
  const inner = ghost ? (valid ? '#E9F7E9' : '#F8E7E7') : '#DDB893';
  return (
    <group>
      <RoundedBox args={[1.86, 0.06, 0.52]} radius={0.02} smoothness={4} position={[0, 1.68, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={wood} roughness={0.72} metalness={0.04} />
      </RoundedBox>
      <RoundedBox args={[1.78, 1.6, 0.08]} radius={0.02} smoothness={4} position={[0, 0.86, -0.19]} receiveShadow>
        <meshStandardMaterial color={inner} roughness={0.84} />
      </RoundedBox>
      <RoundedBox args={[0.1, 1.72, 0.48]} radius={0.02} smoothness={4} position={[-0.88, 0.86, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={woodDark} roughness={0.74} />
      </RoundedBox>
      <RoundedBox args={[0.1, 1.72, 0.48]} radius={0.02} smoothness={4} position={[0.88, 0.86, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={woodDark} roughness={0.74} />
      </RoundedBox>
      {[0.32, 0.92, 1.46].map((y) => (
        <RoundedBox key={y} args={[1.72, 0.06, 0.46]} radius={0.015} smoothness={4} position={[0, y, 0.01]} castShadow receiveShadow>
          <meshStandardMaterial color={wood} roughness={0.74} metalness={0.04} />
        </RoundedBox>
      ))}
      <RoundedBox args={[1.86, 0.12, 0.54]} radius={0.02} smoothness={4} position={[0, 0.08, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={woodDark} roughness={0.76} />
      </RoundedBox>
      {[[-0.74, -0.18], [0.74, -0.18], [-0.74, 0.18], [0.74, 0.18]].map(([x, z], i) => (
        <mesh key={i} position={[x, -0.02, z]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 0.16, 16]} />
          <meshStandardMaterial color={woodDark} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

export function LibraryShelfModel({ ghost = false, valid = true }: Props) {
  const books = useLibraryStore((s) => s.books);
  const moveBookToSlot = useLibraryStore((s) => s.moveBookToSlot);
  const focusMode = useRoomStore((s) => s.focusMode);
  const camera = useThree((s) => s.camera);
  const raycaster = useThree((s) => s.raycaster);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<[number, number, number] | null>(null);
  const [targetSlot, setTargetSlot] = useState<{ shelf: number; index: number } | null>(null);
  const [activeSlotMenu, setActiveSlotMenu] = useState<{ shelf: number; index: number } | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const planeHit = useMemo(() => new THREE.Vector3(), []);
  const dragStartWorld = useRef<THREE.Vector3 | null>(null);

  const shelfBooks = useMemo(() => {
    const source = books.length > 0 ? books : DEMO_BOOKS;
    return [...source].sort((a, b) => (a.shelf_position ?? 0) - (b.shelf_position ?? 0)).slice(0, SHELF_COUNT * BOOKS_PER_SHELF);
  }, [books]);

  const occupied = useMemo(() => {
    const set = new Set<number>();
    for (const b of shelfBooks) set.add(b.shelf_position ?? 0);
    return set;
  }, [shelfBooks]);

  const interactive = !ghost && focusMode === 'biblioteca' && !draggingId;

  useEffect(() => {
    if (focusMode !== 'biblioteca') { setHoveredId(null); setActiveSlotMenu(null); }
  }, [focusMode]);

  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (!draggingId || !dragStartWorld.current || !groupRef.current) return;
      const rect = (ev.target as HTMLElement | null)?.ownerDocument?.defaultView ? undefined : undefined;
      // use NDC from window event via three raycaster requires pointer; fallback compute from DOM canvas not available here.
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [draggingId]);

  const beginDrag = (book: LibraryBook, e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current) return;
    setDraggingId(book.id);
    setActiveSlotMenu(null);
    const world = new THREE.Vector3();
    groupRef.current.getWorldPosition(world);
    // drag plane in world z of shelf front
    const shelfFrontWorld = world.clone().add(new THREE.Vector3(0, 0, 0.2).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion())));
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion()));
    dragPlane.setFromNormalAndCoplanarPoint(normal, shelfFrontWorld);
    raycaster.setFromCamera(e.pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, planeHit);
    dragStartWorld.current = planeHit.clone();
    setDragOffset([0, 0, 0]);
    setTargetSlot(slotFromPosition(book.shelf_position));
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingId || !dragStartWorld.current || !groupRef.current) return;
    e.stopPropagation();
    raycaster.setFromCamera(e.pointer, camera);
    if (!raycaster.ray.intersectPlane(dragPlane, planeHit)) return;
    const deltaWorld = planeHit.clone().sub(dragStartWorld.current);
    const inv = groupRef.current.getWorldQuaternion(new THREE.Quaternion()).invert();
    deltaWorld.applyQuaternion(inv);
    // clamp inside shelf
    const clampedX = THREE.MathUtils.clamp(deltaWorld.x, -SHELF_WIDTH / 2, SHELF_WIDTH / 2);
    const clampedY = THREE.MathUtils.clamp(deltaWorld.y, -0.2, 1.2);
    setDragOffset([clampedX, clampedY, 0.16]);

    // compute target slot from local point
    const moving = shelfBooks.find((b) => b.id === draggingId);
    const base = moving ? bookLayout(moving, 0) : null;
    const localX = (base?.x ?? 0) + clampedX;
    const localY = (base?.y ?? 0.7) + clampedY;
    const shelf = localY > 0.95 ? 1 : 0;
    const idx = Math.round((localX - SHELF_START_X) / SLOT_W);
    setTargetSlot({ shelf: THREE.MathUtils.clamp(shelf, 0, SHELF_COUNT - 1), index: THREE.MathUtils.clamp(idx, 0, BOOKS_PER_SHELF - 1) });
  };

  const finishDrag = async (cancelled = false) => {
    const bookId = draggingId;
    const slot = targetSlot;
    setDraggingId(null);
    setDragOffset(null);
    setTargetSlot(null);
    dragStartWorld.current = null;
    if (cancelled || !bookId || !slot) return;
    await moveBookToSlot(bookId, slot.shelf, slot.index);
  };

  const onBookClick = (book: LibraryBook) => {
    if (draggingId) return;
    window.dispatchEvent(new CustomEvent('open-book', { detail: { bookId: book.id } }));
  };

  const openSlotAction = (shelf: number, index: number) => {
    if (occupied.has(positionFromSlot(shelf, index))) return;
    setActiveSlotMenu({ shelf, index });
  };

  const createInSlot = async (shelf: number, index: number, scan: boolean) => {
    const book = await useLibraryStore.getState().createBook({ shelf, index });
    setActiveSlotMenu(null);
    if (scan) {
      window.dispatchEvent(new CustomEvent('open-book-scanner', { detail: { bookId: book.id, face: 'spine' } }));
    } else {
      window.dispatchEvent(new CustomEvent('open-book', { detail: { bookId: book.id } }));
    }
  };

  return (
    <group
      ref={groupRef}
      onPointerMove={handlePointerMove}
      onPointerUp={() => { if (draggingId) void finishDrag(false); }}
      onPointerLeave={() => { if (draggingId) void finishDrag(true); }}
    >
      <ShelfFrame ghost={ghost} valid={valid} />

      {/* target slot highlight */}
      {draggingId && targetSlot && (
        <mesh position={[SHELF_START_X + targetSlot.index * SLOT_W, SHELF_CENTERS_Y[targetSlot.shelf] + BOOK_H / 2 + 0.01, 0.07]} raycast={noRaycast}>
          <boxGeometry args={[SLOT_W - 0.04, BOOK_H + 0.06, BOOK_D + 0.02]} />
          <meshBasicMaterial color={occupied.has(positionFromSlot(targetSlot.shelf, targetSlot.index)) ? '#FFD9A8' : '#AEE9D8'} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}

      {/* empty slot + indicators */}
      {!ghost && focusMode === 'biblioteca' && Array.from({ length: SHELF_COUNT }).flatMap((_, shelf) =>
        Array.from({ length: BOOKS_PER_SHELF }).map((__, index) => {
          const pos = positionFromSlot(shelf, index);
          if (occupied.has(pos)) return null;
          const p = slotPosition(shelf, index);
          const isMenu = activeSlotMenu?.shelf === shelf && activeSlotMenu.index === index;
          return (
            <group key={\`slot-\${shelf}-\${index}\`} position={[p.x, p.y, p.z]}>
              <mesh
                onPointerOver={(e) => { e.stopPropagation(); }}
                onClick={(e) => { e.stopPropagation(); openSlotAction(shelf, index); }}
              >
                <boxGeometry args={[SLOT_W - 0.06, BOOK_H - 0.04, BOOK_D - 0.04]} />
                <meshBasicMaterial color="#FFFFFF" transparent opacity={isMenu ? 0.12 : 0.04} depthWrite={false} />
              </mesh>
              <mesh raycast={noRaycast} position={[0, -0.02, 0.16]}>
                <planeGeometry args={[0.09, 0.09]} />
                <meshBasicMaterial color="#9A7C67" transparent opacity={0.55} depthWrite={false} />
              </mesh>
              <mesh raycast={noRaycast} position={[0, -0.02, 0.165]}>
                <boxGeometry args={[0.045, 0.008, 0.001]} />
                <meshBasicMaterial color="#8A6A58" transparent opacity={0.85} />
              </mesh>
              <mesh raycast={noRaycast} position={[0, -0.02, 0.165]}>
                <boxGeometry args={[0.008, 0.045, 0.001]} />
                <meshBasicMaterial color="#8A6A58" transparent opacity={0.85} />
              </mesh>

              {isMenu && (
                <group position={[0, 0.22, 0.24]}>
                  <mesh onClick={(e) => { e.stopPropagation(); void createInSlot(shelf, index, false); }} position={[-0.055, 0, 0]}>
                    <boxGeometry args={[0.1, 0.06, 0.02]} />
                    <meshStandardMaterial color="#F5EBDD" roughness={0.7} />
                  </mesh>
                  <mesh onClick={(e) => { e.stopPropagation(); void createInSlot(shelf, index, true); }} position={[0.055, 0, 0]}>
                    <boxGeometry args={[0.1, 0.06, 0.02]} />
                    <meshStandardMaterial color="#E7F1EA" roughness={0.7} />
                  </mesh>
                </group>
              )}
            </group>
          );
        })
      )}

      {shelfBooks.map((book) => (
        <BookMesh
          key={book.id}
          book={book}
          selected={false}
          ghost={ghost}
          valid={valid}
          interactive={!ghost && focusMode === 'biblioteca'}
          dragging={draggingId === book.id}
          dragOffset={draggingId === book.id ? dragOffset : null}
          hovered={hoveredId === book.id}
          onHover={setHoveredId}
          onClickBook={onBookClick}
          onDragStart={beginDrag}
        />
      ))}

      {/* simple legend while focused */}
      {!ghost && focusMode === 'biblioteca' && activeSlotMenu && (
        <group position={[SHELF_START_X + activeSlotMenu.index * SLOT_W, SHELF_CENTERS_Y[activeSlotMenu.shelf] + 0.45, 0.28]} raycast={noRaycast}>
          {/* visual only; actual hit areas are meshes above */}
        </group>
      )}
    </group>
  );
}
`;
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx', s);
console.log('ok');
