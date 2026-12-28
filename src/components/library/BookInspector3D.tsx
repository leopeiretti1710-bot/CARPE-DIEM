import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Camera, Check, ChevronLeft, ImagePlus, Pencil, Plus, Star, Trash2, Users } from 'lucide-react';
import { FACE_FIELDS, STATUS_LABELS, type BookFace, type BookStatus, type LibraryBook } from '../../data/library';
import { useLibraryStore } from '../../store/useLibraryStore';
import {
  createFallbackCoverTexture,
  createFallbackSpineTexture,
  paletteFor,
  sizeFor,
} from '../../lib/bookAppearance';
import { getSupabase, resolveBookAssetUrl, supabaseConfigured } from '../../lib/supabase';
import { makeTexture } from '../../lib/canvas';

type Props = { book: LibraryBook; onClose: () => void; onScanFace: (face: BookFace) => void; };
type Tab = 'caras' | 'notas' | 'fragmentos' | 'ajustes';

const FACE_ORDER: BookFace[] = ['cover', 'spine', 'edge', 'back_cover', 'top', 'bottom'];
const FACE_SHORT: Record<BookFace, string> = { cover: 'Tapa', spine: 'Lomo', edge: 'Canto', back_cover: 'Contratapa', top: 'Arriba', bottom: 'Abajo' };
const ROTATIONS: Record<BookFace, [number, number, number]> = {
  cover: [0.08, -0.42, 0],
  spine: [0.06, Math.PI / 2, 0],
  back_cover: [0.08, Math.PI - 0.42, 0],
  edge: [0.06, -Math.PI / 2, 0],
  top: [-1.15, 0, 0],
  bottom: [1.15, 0, 0],
};
const INSPECTOR_SCALE = 2.15;

function capturePointer(e: ThreeEvent<PointerEvent>) {
  (e.target as unknown as { setPointerCapture?: (id: number) => void } | null)?.setPointerCapture?.(e.pointerId);
}
function releasePointer(e: ThreeEvent<PointerEvent>) {
  (e.target as unknown as { releasePointerCapture?: (id: number) => void } | null)?.releasePointerCapture?.(e.pointerId);
}

type HighlightLike = { page_number: number; page_end?: number | null; excerpt: string; observation?: string | null };

function drawWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines: number): number {
  let lineY = y;
  let line = '';
  let count = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      if (count >= maxLines - 1) break;
      ctx.fillText(line, x, lineY);
      lineY += lineH;
      count++;
      line = word;
    } else line = test;
  }
  if (line && count < maxLines) {
    ctx.fillText(line, x, lineY);
    lineY += lineH;
  }
  return lineY;
}

/** Página izquierda: título, autor, estado, estrellas y progreso (una sola vez). */
function makeLeftPageTexture(book: LibraryBook, palette: ReturnType<typeof paletteFor>): THREE.Texture {
  return makeTexture(512, 720, (ctx) => {
    ctx.fillStyle = '#FBF4EA';
    ctx.fillRect(0, 0, 512, 720);
    ctx.strokeStyle = '#E2D2BE';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 444, 652);
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.dark;
    ctx.fillRect(34, 34, 444, 12);
    ctx.fillStyle = '#6E5A4C';
    ctx.font = 'bold 32px Georgia, serif';
    const endY = drawWrapped(ctx, book.title || 'Libro sin título', 256, 104, 384, 40, 3);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillStyle = '#8A766A';
    ctx.fillText((book.author || 'Autor desconocido').slice(0, 34), 256, endY + 18);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#9A7C67';
    ctx.fillText(STATUS_LABELS[book.status] ?? 'Por leer', 256, endY + 66);
    const rating = Math.max(0, Math.min(5, book.rating ?? 0));
    ctx.font = '30px Georgia, serif';
    ctx.fillStyle = '#E0A45A';
    ctx.fillText('★'.repeat(rating) + '☆'.repeat(5 - rating), 256, endY + 112);
    if (book.page_count) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#A08D80';
      ctx.fillText(`${book.page_count} páginas`, 256, endY + 148);
    }
    const progress = book.page_count ? Math.min(1, (book.current_page ?? 0) / book.page_count) : 0;
    ctx.fillStyle = '#E7DACB';
    ctx.fillRect(96, 432, 320, 8);
    ctx.fillStyle = palette.main;
    ctx.fillRect(96, 432, 320 * progress, 8);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#8A766A';
    ctx.fillText(`Progreso: ${book.current_page ?? 0}${book.page_count ? ` / ${book.page_count}` : ''}`, 256, 470);
    ctx.fillStyle = '#E4D7C8';
    for (let i = 0; i < 5; i++) ctx.fillRect(116, 540 + i * 24, i % 2 === 0 ? 260 : 300, 2);
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillStyle = '#9A8576';
    ctx.fillText('— ' + String(book.current_page || 1) + ' —', 256, 686);
  });
}

/** Página derecha: únicamente Notas o Fragmentos. */
function makeRightPageTexture(book: LibraryBook, highlights: HighlightLike[], showFragments: boolean): THREE.Texture {
  return makeTexture(512, 720, (ctx) => {
    ctx.fillStyle = '#FFF9F1';
    ctx.fillRect(0, 0, 512, 720);
    ctx.strokeStyle = '#E6D8C6';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 444, 652);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8A6A5A';
    ctx.font = 'bold 18px system-ui, sans-serif';
    let y = 78;
    if (showFragments) {
      ctx.fillText('FRAGMENTOS', 60, y);
      y += 34;
      if (highlights.length === 0) {
        ctx.fillStyle = '#8A766A';
        ctx.font = 'italic 20px Georgia, serif';
        drawWrapped(ctx, 'Todavía no guardaste fragmentos. Anotá un pasaje en la pestaña Fragmentos y va a aparecer acá.', 60, y, 392, 30, 8);
      } else {
        for (const h of highlights.slice(0, 4)) {
          ctx.fillStyle = '#C96D52';
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.fillText(`p. ${h.page_number}${h.page_end ? '–' + h.page_end : ''}`, 60, y);
          y += 26;
          ctx.fillStyle = '#3B2F2A';
          ctx.font = 'italic 17px Georgia, serif';
          y = drawWrapped(ctx, `“${h.excerpt}”`, 60, y, 392, 24, 5) + 20;
          if (y > 610) break;
        }
      }
    } else {
      ctx.fillText('NOTAS', 60, y);
      y += 34;
      const notes = (book.notes || '').trim();
      if (!notes) {
        ctx.fillStyle = '#8A766A';
        ctx.font = 'italic 20px Georgia, serif';
        drawWrapped(ctx, 'Tus notas aparecen acá mientras escribís en la pestaña Notas.', 60, y, 392, 30, 8);
      } else {
        ctx.fillStyle = '#3B2F2A';
        ctx.font = '18px Georgia, serif';
        drawWrapped(ctx, notes, 60, y, 392, 27, 18);
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9A8576';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText(String(book.current_page || 1), 256, 686);
  });
}

function BookRig({
  book,
  activeFace,
  openAmount,
  highlights,
  showFragments,
  onDoubleTap,
  onDragStateChange,
}: {
  book: LibraryBook;
  activeFace: BookFace;
  openAmount: number;
  highlights: HighlightLike[];
  showFragments: boolean;
  onDoubleTap: () => void;
  onDragStateChange: (dragging: boolean) => void;
}) {
  const urls = useLibraryStore((s) => s.faceUrls);
  const palette = paletteFor(book);
  const [physW, physH, physD] = sizeFor(book);
  const bw = physW * INSPECTOR_SCALE;
  const bh = physH * INSPECTOR_SCALE;
  const bd = physD * INSPECTOR_SCALE;
  const showCover = book.display_mode === 'cover';
  const [textures, setTextures] = useState<Partial<Record<BookFace, THREE.Texture>>>({});
  const root = useRef<THREE.Group>(null);
  const closed = useRef<THREE.Group>(null);
  const spread = useRef<THREE.Group>(null);
  const enterStart = useRef<number | null>(null);
  const targetQuat = useRef(new THREE.Quaternion());
  const current = useRef(new THREE.Quaternion());
  const faceQuat = useMemo(() => new THREE.Quaternion(), []);
  const frontQuat = useMemo(() => new THREE.Quaternion(), []);
  const drag = useRef({ active: false, pointerId: -1, x: 0, y: 0, vx: 0, vy: 0, rx: 0, ry: 0 });
  const dragQuat = useMemo(() => new THREE.Quaternion(), []);
  const dragEuler = useMemo(() => new THREE.Euler(), []);

  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const entries = (Object.keys(FACE_FIELDS) as BookFace[])
      .map((face) => [face, urls[book.id + ':' + face]] as const)
      .filter((entry) => !!entry[1]) as [BookFace, string][];
    if (entries.length === 0) {
      setTextures((prev) => { if (!Object.keys(prev).length) return prev; Object.values(prev).forEach((t) => t?.dispose()); return {}; });
      return;
    }
    Promise.all(entries.map(async ([face, url]) => {
      const tex = await loader.loadAsync(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return [face, tex] as const;
    })).then((loaded) => {
      if (cancelled) { loaded.forEach(([, t]) => t.dispose()); return; }
      setTextures((prev) => {
        Object.values(prev).forEach((t) => t?.dispose());
        const next: Partial<Record<BookFace, THREE.Texture>> = {};
        for (const [f, t] of loaded) next[f] = t;
        return next;
      });
    }).catch((err) => {
      console.error('[biblioteca] No se pudieron cargar las caras del inspector:', err);
    });
    return () => { cancelled = true; };
  }, [book.id, book.cover_path, book.spine_path, book.back_cover_path, book.edge_path, book.top_path, book.bottom_path, urls]);

  useEffect(() => () => { Object.values(textures).forEach((t) => t?.dispose()); }, []);

  // Mismas texturas de respaldo que LibraryShelfModel: idéntico color de tapa/lomo.
  const fallbackCover = useMemo(() => createFallbackCoverTexture(book, palette), [book.title, book.author, palette]);
  const fallbackSpine = useMemo(() => createFallbackSpineTexture(book, palette), [book.title, palette]);
  useEffect(() => () => { fallbackCover.dispose(); fallbackSpine.dispose(); }, [fallbackCover, fallbackSpine]);

  const coverMat = textures.cover ?? fallbackCover;
  const spineMat = textures.spine ?? fallbackSpine;
  const backMat = textures.back_cover ?? coverMat;
  const edgeMat = textures.edge ?? null;
  const topMat = textures.top ?? null;
  const bottomMat = textures.bottom ?? null;

  const leftPageTexture = useMemo(
    () => makeLeftPageTexture(book, palette),
    [book.title, book.author, book.status, book.rating, book.page_count, book.current_page, palette],
  );
  const rightPageTexture = useMemo(
    () => makeRightPageTexture(book, highlights, showFragments),
    [book.notes, book.current_page, highlights, showFragments],
  );
  useEffect(() => () => leftPageTexture.dispose(), [leftPageTexture]);
  useEffect(() => () => rightPageTexture.dispose(), [rightPageTexture]);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    const now = performance.now();
    if (enterStart.current === null) enterStart.current = now;
    const p = Math.min(1, (now - enterStart.current) / 320);
    const ease = 1 - Math.pow(1 - p, 3);
    // Entrada desde abajo/atrás con rotación ~320 ms.
    g.position.set(0, (1 - ease) * -0.55, (1 - ease) * -0.85 + Math.sin(now / 900) * 0.008 * ease);
    const entryTilt = 1 - ease;
    g.rotation.set(entryTilt * 0.28, entryTilt * -0.6, entryTilt * 0.12);

    const d = drag.current;
    if (!d.active) {
      d.ry += d.vx;
      d.rx = THREE.MathUtils.clamp(d.rx + d.vy, -0.55, 0.55);
      const decay = Math.exp(-delta * 4.2);
      d.vx *= decay;
      d.vy *= decay;
    }
    const t = THREE.MathUtils.clamp(openAmount, 0, 1);
    // Al abrir, la rotación de cara se lleva suavemente a 0 para que el pliego quede de frente.
    faceQuat.setFromEuler(new THREE.Euler(...ROTATIONS[activeFace]));
    targetQuat.current.copy(faceQuat).slerp(frontQuat, t);
    current.current.slerp(targetQuat.current, 1 - Math.exp(-delta * 6));
    dragEuler.set(d.rx * (1 - t), d.ry * (1 - t), 0);
    dragQuat.setFromEuler(dragEuler);
    g.quaternion.copy(current.current).multiply(dragQuat);

    if (closed.current) closed.current.visible = t < 0.92;
    if (spread.current) {
      spread.current.visible = t > 0.04;
      const s = 0.88 + 0.12 * t;
      spread.current.scale.setScalar(s);
      spread.current.position.y = (1 - t) * -0.08 + t * 0.05;
    }
  });

  useEffect(() => {
    const end = () => {
      if (!drag.current.active) return;
      drag.current.active = false;
      onDragStateChange(false);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [onDragStateChange]);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    capturePointer(e);
    drag.current = { ...drag.current, active: true, pointerId: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0 };
    onDragStateChange(true);
  };
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    d.ry += dx * 0.006;
    d.rx = THREE.MathUtils.clamp(d.rx + dy * 0.005, -0.55, 0.55);
    d.vx = dx * 0.006;
    d.vy = dy * 0.005;
  };
  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    d.active = false;
    releasePointer(e);
    onDragStateChange(false);
  };

  const mat = (face: BookFace, fallback: string) => {
    const tex = textures[face];
    return <meshStandardMaterial color={tex ? '#FFFFFF' : fallback} map={tex ?? undefined} roughness={0.72} metalness={0.04} />;
  };

  const closedArgs: [number, number, number] = showCover ? [bd, bh, bw] : [bw, bh, bd];
  // Cada hoja abierta mide el ancho completo de la tapa (bd), no el grosor del lomo (bw).
  const pageW = bd * 0.96;
  const pageH = bh * 0.94;
  const halfX = pageW / 2 + 0.008;

  return (
    <group
      ref={root}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleTap(); }}
    >
      {/* Libro cerrado: mismas medidas, materiales y orientación que en el estante. */}
      <group ref={closed} name="closedBook">
        <mesh>
          <boxGeometry args={closedArgs} />
          <meshStandardMaterial attach="material-0" color={palette.dark} roughness={0.78} map={showCover ? spineMat : edgeMat ?? coverMat} />
          <meshStandardMaterial attach="material-1" color={palette.dark} roughness={0.78} map={edgeMat ?? coverMat} />
          <meshStandardMaterial attach="material-2" color="#EFE3D1" roughness={0.9} map={topMat ?? undefined} />
          <meshStandardMaterial attach="material-3" color="#EFE3D1" roughness={0.9} map={bottomMat ?? undefined} />
          <meshStandardMaterial attach="material-4" color={palette.dark} roughness={0.78} map={showCover ? coverMat : spineMat} />
          <meshStandardMaterial attach="material-5" color={palette.dark} roughness={0.78} map={backMat} />
        </mesh>
      </group>

      {/* Spread abierto: tapas del mismo color/textura, dos bloques crema, spineBridge y exactamente dos hojas en Z escalonado. */}
      <group ref={spread} name="openSpread" visible={false}>
        <mesh name="leftCover" position={[-halfX, 0, -0.005]}>
          <boxGeometry args={[pageW + 0.03, bh + 0.02, 0.01]} />
          {mat('back_cover', palette.dark)}
        </mesh>
        <mesh name="rightCover" position={[halfX, 0, 0.001]}>
          <boxGeometry args={[pageW + 0.03, bh + 0.02, 0.01]} />
          {mat('cover', palette.main)}
        </mesh>
        <mesh name="spineBridge" position={[0, 0, 0.005]}>
          <boxGeometry args={[0.036, pageH, 0.014]} />
          <meshStandardMaterial color={palette.dark} roughness={0.78} map={spineMat} />
        </mesh>
        {/* Bloques de papel crema, con Z estrictamente escalonados. */}
        <mesh name="leftPaperBlock" position={[-halfX, 0, 0.014]}>
          <boxGeometry args={[pageW, pageH, 0.02]} />
          <meshStandardMaterial color="#F3E9D8" roughness={0.96} />
        </mesh>
        <mesh name="rightPaperBlock" position={[halfX, 0, 0.02]}>
          <boxGeometry args={[pageW, pageH, 0.02]} />
          <meshStandardMaterial color="#F6EDE0" roughness={0.96} />
        </mesh>
        <mesh name="leftPageMesh" position={[-halfX, 0, 0.038]}>
          <planeGeometry args={[pageW - 0.016, pageH - 0.016]} />
          <meshStandardMaterial color="#FFFFFF" map={leftPageTexture} roughness={0.96} />
        </mesh>
        <mesh name="rightPageMesh" position={[halfX, 0, 0.048]}>
          <planeGeometry args={[pageW - 0.016, pageH - 0.016]} />
          <meshStandardMaterial color="#FFFFFF" map={rightPageTexture} roughness={0.96} />
        </mesh>
        <mesh name="pageFlipMesh" position={[0, 0, 0.058]} visible={false}>
          <planeGeometry args={[pageW - 0.016, pageH - 0.016]} />
          <meshStandardMaterial color="#FAF2E6" roughness={0.96} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

/** Encuadre del doble pliego abierto calculado por FOV y aspecto, sin dejarlo de costado. */
function BookCameraRig({ openAmount, spreadSize, controlsRef }: {
  openAmount: number;
  spreadSize: [number, number];
  controlsRef: RefObject<any>;
}) {
  const { camera, size } = useThree();
  const transition = useRef<{
    start: number;
    from: THREE.Vector3;
    to: THREE.Vector3;
    targetFrom: THREE.Vector3;
    targetTo: THREE.Vector3;
  } | null>(null);

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const tanV = Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2);
    const isOpen = openAmount > 0.5;
    const [spreadW, spreadH] = spreadSize;
    const fit = Math.max((spreadH / 2) / tanV, (spreadW / 2) / (tanV * aspect));
    const dist = isOpen ? THREE.MathUtils.clamp(fit * 1.55, 2.2, 4.6) : 3.3;
    const controls = controlsRef.current;
    transition.current = {
      start: performance.now(),
      from: camera.position.clone(),
      to: new THREE.Vector3(0, isOpen ? 0.06 : 0.12, dist),
      targetFrom: controls ? controls.target.clone() : new THREE.Vector3(),
      targetTo: new THREE.Vector3(0, isOpen ? 0.04 : 0, 0),
    };
  }, [openAmount, spreadSize, camera, size.width, size.height, controlsRef]);

  useFrame(() => {
    const tr = transition.current;
    if (!tr) return;
    const p = Math.min(1, (performance.now() - tr.start) / 360);
    const ease = 1 - Math.pow(1 - p, 3);
    camera.position.lerpVectors(tr.from, tr.to, ease);
    if (controlsRef.current) {
      controlsRef.current.target.lerpVectors(tr.targetFrom, tr.targetTo, ease);
      controlsRef.current.update();
    } else {
      camera.lookAt(tr.targetTo);
    }
    if (p >= 1) transition.current = null;
  });

  return null;
}

function Stars({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(value === n ? null : n)} className="min-h-[44px] min-w-[44px] rounded-lg" aria-label={`${n} estrellas`}>
          <Star size={20} className="mx-auto" fill={(value ?? 0) >= n ? '#E0A45A' : 'none'} color={(value ?? 0) >= n ? '#E0A45A' : '#9A8B84'} />
        </button>
      ))}
    </div>
  );
}

export function BookInspector3D({ book, onClose, onScanFace }: Props) {
  const updateBook = useLibraryStore((s) => s.updateBook);
  const updateBookFace = useLibraryStore((s) => s.updateBookFace);
  const deleteBook = useLibraryStore((s) => s.deleteBook);
  const highlights = useLibraryStore((s) => s.highlights);
  const addHighlight = useLibraryStore((s) => s.addHighlight);
  const updateHighlight = useLibraryStore((s) => s.updateHighlight);
  const deleteHighlight = useLibraryStore((s) => s.deleteHighlight);
  const applyIdentifiedCandidate = useLibraryStore((s) => s.applyIdentifiedCandidate);
  const applyCommunityFace = useLibraryStore((s) => s.applyCommunityFace);
  const lastIdentification = useLibraryStore((s) => s.lastIdentification[book.id]);
  const notice = useLibraryStore((s) => s.notice);
  const faceUrls = useLibraryStore((s) => s.faceUrls);

  const [tab, setTab] = useState<Tab>('caras');
  const [activeFace, setActiveFace] = useState<BookFace>('cover');
  const [expanded, setExpanded] = useState(false);
  const [openAmount, setOpenAmount] = useState(0);
  const [rigDragging, setRigDragging] = useState(false);
  const [community, setCommunity] = useState<Array<{ face: BookFace; storage_path: string; previewUrl: string | null }>>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [showCommunity, setShowCommunity] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRemoveFace, setConfirmRemoveFace] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ pageNumber: '', pageEnd: '', excerpt: '', observation: '' });
  const draftRef = useRef({ pageNumber: '', pageEnd: '', excerpt: '', observation: '' });
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const controlsRef = useRef<any>(null);
  const spreadSize = useMemo<[number, number]>(() => {
    const [, h, d] = sizeFor(book);
    const pageW = d * INSPECTOR_SCALE * 0.96;
    return [pageW * 2 + 0.016, h * INSPECTOR_SCALE * 0.94 + 0.02];
  }, [book]);

  useEffect(() => {
    setImgErrors({}); setConfirmDelete(false); setConfirmRemoveFace(false); setDeleteError(null);
  }, [book.id, book.cover_path, book.spine_path, book.back_cover_path, book.edge_path, book.top_path, book.bottom_path]);

  const handleDelete = async () => {
    try {
      await deleteBook(book.id);
      onClose();
    } catch (err) {
      console.error(`[biblioteca] No se pudo eliminar el libro ${book.id} desde el inspector:`, err);
      setDeleteError(err instanceof Error ? `No se pudo eliminar el libro: ${err.message}` : 'No se pudo eliminar el libro. Probá de nuevo.');
    }
  };

  const handleRemoveFace = async () => {
    try {
      await updateBookFace(book.id, activeFace, null);
      setConfirmRemoveFace(false);
    } catch (err) {
      console.error(`[biblioteca] No se pudo quitar la cara "${activeFace}" del libro ${book.id}:`, err);
      setDeleteError('No se pudo quitar la foto. Probá de nuevo.');
    }
  };

  const bookHighlights = useMemo(
    () => highlights.filter((h) => h.book_id === book.id).sort((a, b) => a.page_number - b.page_number || (a.page_end ?? 0) - (b.page_end ?? 0)),
    [highlights, book.id],
  );

  // Un solo estado de apertura coherente por pestaña: Fragmentos → Ajustes no cierra ni reabre el libro.
  useEffect(() => {
    setOpenAmount(tab === 'caras' ? 0 : 1);
  }, [tab]);

  useEffect(() => {
    const onTab = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id === 'book-faces') setTab('caras');
      if (id === 'book-notes') setTab('notas');
      if (id === 'book-frags') setTab('fragmentos');
      if (id === 'book-settings') setTab('ajustes');
      if (id === 'book-mode') void updateBook(book.id, { display_mode: book.display_mode === 'cover' ? 'spine' : 'cover' });
    };
    window.addEventListener('inspector-tab', onTab as EventListener);
    return () => window.removeEventListener('inspector-tab', onTab as EventListener);
  }, [book.display_mode, book.id, updateBook]);

  const isbn = (book.isbn ?? '').replace(/[^0-9Xx]/g, '');
  const canShowCommunity = supabaseConfigured && isbn.length >= 10;

  const loadCommunity = useCallback(async () => {
    if (!canShowCommunity) { setCommunity([]); return; }
    setLoadingCommunity(true);
    try {
      const sb = getSupabase();
      if (!sb) { setCommunity([]); return; }
      const { data } = await sb.from('community_book_faces').select('face,storage_path,created_at').eq('isbn', isbn).order('created_at', { ascending: false }).limit(24);
      const rows = ((data ?? []) as Array<{ face: BookFace; storage_path: string }>);
      const seen = new Set<string>();
      const deduped: Array<{ face: BookFace; storage_path: string }> = [];
      for (const row of rows) { if (!seen.has(row.face)) { seen.add(row.face); deduped.push(row); } }
      const withPreview = await Promise.all(deduped.map(async (row) => ({ ...row, previewUrl: await resolveBookAssetUrl(row.storage_path) })));
      setCommunity(withPreview);
    } catch (err) {
      console.error('[biblioteca] No se pudieron cargar las caras de la comunidad:', err);
    } finally { setLoadingCommunity(false); }
  }, [canShowCommunity, isbn]);

  useEffect(() => { void loadCommunity(); }, [loadCommunity]);
  useEffect(() => { const h = () => { void loadCommunity(); }; window.addEventListener('community-faces-updated', h); return () => window.removeEventListener('community-faces-updated', h); }, [loadCommunity]);

  const resetDraft = () => { const d = { pageNumber: '', pageEnd: '', excerpt: '', observation: '' }; draftRef.current = d; setDraft(d); setEditingId(null); };
  const saveHighlight = async () => {
    const d = draftRef.current;
    const page = Number.parseInt(d.pageNumber, 10);
    if (!Number.isFinite(page) || page <= 0 || !d.excerpt.trim()) return;
    const payload = { book_id: book.id, page_number: page, page_end: d.pageEnd ? Number.parseInt(d.pageEnd, 10) : null, excerpt: d.excerpt.trim(), observation: d.observation.trim() };
    if (editingId) await updateHighlight(editingId, payload); else await addHighlight(payload);
    resetDraft();
  };

  const candidates = (lastIdentification?.candidates ?? []).filter((c) => c.title);

  const onPickFile = async (file: File | null) => {
    if (!file) return;
    await updateBookFace(book.id, activeFace, file);
  };

  const isFaces = tab === 'caras';
  const sheetH = expanded
    ? 'min(72dvh, 720px)'
    : isFaces ? 'min(40dvh, 410px)' : 'min(56dvh, 600px)';

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-white/10 backdrop-blur-[3px]" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="relative min-h-0 flex-[1_1_58%]" style={{ background: 'radial-gradient(ellipse at 50% 38%, rgba(255,250,242,0.24) 0%, rgba(246,236,224,0.12) 60%, rgba(240,228,214,0.04) 100%)' }}>
        <div className="absolute left-4 top-4 z-10 flex items-center gap-2">
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md" aria-label="Cerrar inspector" title="Cerrar">
            <ChevronLeft size={22} />
          </button>
        </div>
        {tab === 'caras' && (
          <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2">
            <span className="rounded-full bg-black/30 px-3 py-2 text-[11px] font-semibold text-white/90 backdrop-blur-md">Cara activa: {FACE_SHORT[activeFace]}</span>
          </div>
        )}
        <div className="absolute right-4 top-4 z-10">
          <button type="button" onClick={() => setOpenAmount((v) => (v > 0.5 ? 0 : 1))} className="min-h-[44px] rounded-full bg-[#F3E5D6]/90 px-4 text-sm font-semibold text-[#5A3E2F] shadow backdrop-blur-md">
            {openAmount > 0.5 ? 'Cerrar libro' : 'Abrir libro'}
          </button>
        </div>

        <div className="absolute inset-0 pt-10">
          <Canvas camera={{ position: [0, 0.12, 3.3], fov: 32 }} dpr={[1, 1.8]} gl={{ alpha: true }}>
            <ambientLight intensity={0.9} />
            <directionalLight position={[2.5, 4, 3]} intensity={1.2} />
            <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#FFDCC0" />
            <BookRig
              book={book}
              activeFace={activeFace}
              openAmount={openAmount}
              highlights={bookHighlights}
              showFragments={tab === 'fragmentos'}
              onDoubleTap={() => setOpenAmount((v) => (v > 0.5 ? 0 : 1))}
              onDragStateChange={setRigDragging}
            />
            <BookCameraRig openAmount={openAmount} spreadSize={spreadSize} controlsRef={controlsRef} />
            <OrbitControls ref={controlsRef} enablePan={false} enableRotate={!rigDragging} minDistance={2.2} maxDistance={4.8} />
          </Canvas>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[520px] flex-[0_0_auto] flex-col rounded-t-[28px] border-t border-[#E7D7C8] bg-[#FAF4EC]/90 shadow-[0_-8px_28px_rgba(90,70,55,0.10)] backdrop-blur-xl" style={{ height: sheetH, minHeight: isFaces ? undefined : 'min(44dvh, 440px)', transition: 'height 220ms ease' }}>
        <div className="flex items-center justify-center pt-2">
          <button type="button" className="h-1.5 w-12 rounded-full bg-[#D8CABB]" onClick={() => setExpanded((v) => !v)} aria-label={expanded ? 'Compactar panel' : 'Expandir panel'} />
        </div>

        <div className="flex gap-1 border-b border-[#E8DACC] px-3 pt-2">
          {([['caras', 'Caras 3D'], ['notas', 'Notas'], ['fragmentos', 'Fragmentos'], ['ajustes', 'Ajustes']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`min-h-[44px] flex-1 rounded-t-xl px-2 text-[13px] font-semibold ${tab === id ? 'bg-white text-[#3B2F2A]' : 'text-[#7A655A]'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-3">
          {tab === 'caras' && (
            <div>
              <div className="grid grid-cols-6 gap-1.5">
                {FACE_ORDER.map((face) => {
                  const url = faceUrls[book.id + ':' + face];
                  const active = activeFace === face;
                  return (
                    <button key={face} type="button" data-book-face-target={face} onClick={() => { setActiveFace(face); window.dispatchEvent(new CustomEvent('book-face-target', { detail: { face } })); }} className={`relative flex min-h-[66px] flex-col items-center justify-center rounded-xl border p-1 ${active ? 'border-[#C96D52] bg-[#FFF8F3]' : 'border-[#E6D8CA] bg-white'}`}>
                      <div className="flex h-9 w-full items-center justify-center overflow-hidden rounded-lg" style={{ backgroundColor: paletteFor(book)[face === 'spine' ? 'dark' : 'main'] }}>
                        {url && !imgErrors[face] ? <img src={url} alt={FACE_SHORT[face]} className="h-full w-full object-contain" onError={() => setImgErrors((p) => ({ ...p, [face]: true }))} /> : <span className="text-base font-bold text-white/85" aria-hidden="true">✦</span>}
                      </div>
                      <span className="mt-1 text-[9px] font-semibold leading-tight text-[#5A433A]">{FACE_SHORT[face]}</span>
                      {url && <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white"><Check size={10} /></span>}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 px-1 pb-1">
                <button type="button" onClick={() => onScanFace(activeFace)} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C96D52] px-4 text-sm font-semibold text-white"><Camera size={16} /> Escanear</button>
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#DFCDBD] bg-white px-4 text-sm font-semibold text-[#5A433A]">
                  <ImagePlus size={16} /> Galería
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { void onPickFile(e.target.files?.[0] ?? null); e.currentTarget.value = ''; }} />
                </label>
                {!confirmRemoveFace && (
                  <button type="button" onClick={() => setConfirmRemoveFace(true)} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E8D2CA] bg-white px-4 text-sm font-semibold text-[#A14E42]"><Trash2 size={16} /> Quitar</button>
                )}
              </div>
              {confirmRemoveFace && (
                <div role="alertdialog" aria-label="Confirmar quitar foto" className="mt-2 rounded-2xl border border-[#F0C6BE] bg-[#FFF5F3] p-3">
                  <p className="text-sm font-semibold text-[#8C332C]">¿Quitar la foto de {FACE_SHORT[activeFace].toLowerCase()}?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void handleRemoveFace()} className="min-h-[44px] rounded-xl bg-[#B43E35] px-4 text-sm font-semibold text-white">Confirmar</button>
                    <button type="button" onClick={() => setConfirmRemoveFace(false)} className="min-h-[44px] rounded-xl border border-[#E6D8CA] bg-white px-4 text-sm font-semibold text-[#5A433A]">Cancelar</button>
                  </div>
                </div>
              )}
              {deleteError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">{deleteError}</p>}

              {canShowCommunity && (
                <div className="mt-3 rounded-2xl border border-[#E7D8CA] bg-white/80 p-3">
                  <button type="button" onClick={() => { setShowCommunity((v) => !v); void loadCommunity(); }} className="inline-flex min-h-[40px] items-center gap-2 text-sm font-semibold text-[#5A433A]">
                    <Users size={16} /> Comunidad {community.length ? `(${community.length})` : ''}
                  </button>
                  {showCommunity && (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {loadingCommunity && <p className="col-span-3 text-xs text-[#7A6257]">Buscando caras compartidas…</p>}
                      {!loadingCommunity && community.length === 0 && <p className="col-span-3 text-xs text-[#7A6257]">No hay caras compartidas para este ISBN.</p>}
                      {community.map((c) => (
                        <button key={`${c.face}-${c.storage_path}`} type="button" onClick={() => void applyCommunityFace(book.id, c.face, c.storage_path)} className="overflow-hidden rounded-xl border border-[#E6D8CA] bg-[#FAF4EC]">
                          <div className="aspect-[4/5] bg-[#F1E7DA]">{c.previewUrl ? <img src={c.previewUrl} alt={FACE_SHORT[c.face]} className="h-full w-full object-cover" /> : null}</div>
                          <p className="px-1 py-1 text-[10px] font-semibold text-[#5A433A]">{FACE_SHORT[c.face]}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {lastIdentification && (lastIdentification.title || lastIdentification.author || candidates.length > 0) && (
                <div className="mt-3 rounded-2xl border border-[#ECDCCB] bg-[#FFF9F2] p-3 text-sm text-[#5A433A]">
                  <p className="font-semibold">Datos detectados</p>
                  <p className="mt-1 text-xs text-[#7A6257]">{lastIdentification.title || 'Sin título'} {lastIdentification.author ? `· ${lastIdentification.author}` : ''} {lastIdentification.isbn ? `· ISBN ${lastIdentification.isbn}` : ''}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => { void loadCommunity(); setTab('caras'); }} className="min-h-[36px] rounded-lg border border-[#E6D8CA] bg-white px-3 text-xs font-semibold">¿No es este?</button>
                  </div>
                  {candidates.length > 1 && (
                    <div className="mt-2 space-y-1">
                      {candidates.slice(0, 4).map((c, i) => (
                        <button key={i} type="button" onClick={() => void applyIdentifiedCandidate(book.id, c)} className="block w-full rounded-lg border border-[#EFE2D4] bg-white px-2 py-2 text-left text-xs">
                          <span className="font-semibold">{c.title || 'Sin título'}</span>{c.author ? <span className="text-[#7A6257]"> · {c.author}</span> : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'notas' && (
            <div className="rounded-2xl border border-[#E7D8CA] bg-[#FFFDF9] p-3">
              <label htmlFor="book-notes-area" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Notas del libro</label>
              <textarea
                id="book-notes-area"
                value={book.notes ?? ''}
                onChange={(e) => void updateBook(book.id, { notes: e.target.value })}
                placeholder="Escribí tus notas acá..."
                rows={expanded ? 14 : 8}
                className="min-h-[180px] w-full resize-y rounded-xl border border-[#E6DACA] bg-white px-3 py-3 text-[16px] leading-relaxed text-[#3B2F2A] outline-none md:text-sm"
              />
            </div>
          )}

          {tab === 'fragmentos' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E7D8CA] bg-white p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">{editingId ? 'Editar fragmento' : 'Nuevo fragmento'}</p>
                <div className="grid grid-cols-2 gap-2">
                  <input inputMode="numeric" placeholder="Página" value={draft.pageNumber} onChange={(e) => { draftRef.current.pageNumber = e.target.value; setDraft({ ...draftRef.current }); }} className="min-h-[44px] rounded-xl border border-[#E6DACA] px-3 text-[16px] md:text-sm" />
                  <input inputMode="numeric" placeholder="Hasta (opc.)" value={draft.pageEnd} onChange={(e) => { draftRef.current.pageEnd = e.target.value; setDraft({ ...draftRef.current }); }} className="min-h-[44px] rounded-xl border border-[#E6DACA] px-3 text-[16px] md:text-sm" />
                </div>
                <textarea placeholder="Fragmento..." value={draft.excerpt} onChange={(e) => { draftRef.current.excerpt = e.target.value; setDraft({ ...draftRef.current }); }} rows={3} className="mt-2 w-full rounded-xl border border-[#E6DACA] px-3 py-2 text-[16px] md:text-sm" />
                <textarea placeholder="Observación (opcional)" value={draft.observation} onChange={(e) => { draftRef.current.observation = e.target.value; setDraft({ ...draftRef.current }); }} rows={2} className="mt-2 w-full rounded-xl border border-[#E6DACA] px-3 py-2 text-[16px] md:text-sm" />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void saveHighlight()} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C96D52] px-4 text-sm font-semibold text-white"><Plus size={16} /> Guardar</button>
                  {editingId && <button type="button" onClick={resetDraft} className="min-h-[44px] rounded-xl border border-[#E6DACA] px-4 text-sm">Cancelar</button>}
                </div>
              </div>
              <div className="space-y-2">
                {bookHighlights.length === 0 ? <p className="text-sm text-[#7A6257]">Todavía no hay fragmentos guardados.</p> : bookHighlights.map((h) => (
                  <div key={h.id} className="rounded-2xl border border-[#E7D8CA] bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#8A6A5A]">p. {h.page_number}{h.page_end ? `–${h.page_end}` : ''}</p>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => { setEditingId(h.id); const d = { pageNumber: String(h.page_number), pageEnd: h.page_end ? String(h.page_end) : '', excerpt: h.excerpt, observation: h.observation || '' }; draftRef.current = d; setDraft(d); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7A6257]" aria-label="Editar"><Pencil size={15} /></button>
                        <button type="button" onClick={() => void deleteHighlight(h.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A14E42]" aria-label="Borrar"><Trash2 size={15} /></button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-[#3B2F2A] whitespace-pre-wrap">“{h.excerpt}”</p>
                    {h.observation && <p className="mt-1 text-xs text-[#7A6257] whitespace-pre-wrap">{h.observation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'ajustes' && (
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Título</span>
                <input value={book.title} onChange={(e) => void updateBook(book.id, { title: e.target.value })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-[16px] md:text-sm" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Autor</span>
                <input value={book.author} onChange={(e) => void updateBook(book.id, { author: e.target.value })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-[16px] md:text-sm" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Páginas</span>
                  <input inputMode="numeric" value={book.page_count ?? ''} onChange={(e) => void updateBook(book.id, { page_count: e.target.value ? Number(e.target.value) : null })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-[16px] md:text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Página actual</span>
                  <input inputMode="numeric" value={book.current_page ?? ''} onChange={(e) => void updateBook(book.id, { current_page: e.target.value ? Number(e.target.value) : null })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-[16px] md:text-sm" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Estado</span>
                <select value={book.status} onChange={(e) => void updateBook(book.id, { status: e.target.value as BookStatus })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-sm font-semibold text-[#5A433A]">
                  {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Mostrar en estante</span>
                <select value={book.display_mode} onChange={(e) => void updateBook(book.id, { display_mode: e.target.value as 'spine' | 'cover' })} className="min-h-[44px] w-full rounded-xl border border-[#E6DACA] bg-white px-3 text-sm font-semibold text-[#5A433A]">
                  <option value="spine">De lomo</option>
                  <option value="cover">De frente</option>
                </select>
              </label>
              <div>
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#8A6A5A]">Calificación</span>
                <Stars value={book.rating ?? null} onChange={(rating) => void updateBook(book.id, { rating })} />
              </div>
              <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[#E6DACA] bg-white px-3 text-sm text-[#5A433A]">
                <input type="checkbox" checked={!!book.share_community_faces} onChange={(e) => void updateBook(book.id, { share_community_faces: e.target.checked })} />
                Compartir caras con la comunidad
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'manual-identify' }))} className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-4 text-sm font-semibold text-[#5A433A]">Buscar datos por lomo</button>
                {!confirmDelete && (
                  <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-[44px] rounded-xl border border-[#F0D2CC] bg-[#FFF7F5] px-4 text-sm font-semibold text-[#A14E42]">Eliminar libro</button>
                )}
              </div>
              {confirmDelete && (
                <div role="alertdialog" aria-label="Confirmar eliminación de libro" className="rounded-2xl border border-[#F0C6BE] bg-[#FFF5F3] p-3">
                  <p className="text-sm font-semibold text-[#8C332C]">¿Eliminar «{book.title || 'este libro'}»?</p>
                  <p className="mt-1 text-xs text-[#8C5B54]">Se borra de este dispositivo y de tu cuenta si iniciaste sesión. No se puede deshacer.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void handleDelete()} className="min-h-[44px] rounded-xl bg-[#B43E35] px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98]">Sí, eliminar libro</button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-[44px] rounded-xl border border-[#E6D8CA] bg-white px-4 text-sm font-semibold text-[#5A433A]">Cancelar</button>
                  </div>
                  {deleteError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">{deleteError}</p>}
                </div>
              )}
              {notice && <p className="text-xs text-[#7A6257]">{notice}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
