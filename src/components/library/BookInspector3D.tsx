import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  Camera,
  Check,
  ChevronLeft,
  ImagePlus,
  Layers3,
  Pencil,
  Plus,
  Settings2,
  Star,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  FACE_FIELDS,
  FACE_LABELS,
  STATUS_LABELS,
  type BookFace,
  type BookHighlight,
  type BookStatus,
  type LibraryBook,
} from '../../data/library';
import { useLibraryStore } from '../../store/useLibraryStore';

type Props = {
  book: LibraryBook;
  onClose: () => void;
  onScanFace: (face: BookFace) => void;
};

type Tab = 'caras' | 'notas' | 'fragmentos' | 'ajustes';

const FACE_ORDER: BookFace[] = ['cover', 'spine', 'edge', 'back_cover', 'top', 'bottom'];

const FALLBACK_COLORS: Record<BookFace, string> = {
  cover: '#E8A45D',
  spine: '#D98C50',
  edge: '#EFE0CF',
  back_cover: '#C98254',
  top: '#F4E7D6',
  bottom: '#D8C7B4',
};

const ROTATIONS: Record<BookFace, [number, number, number]> = {
  cover: [0, 0, 0],
  back_cover: [0, Math.PI, 0],
  spine: [0, -Math.PI / 2, 0],
  edge: [0, Math.PI / 2, 0],
  top: [Math.PI / 2, 0, 0],
  bottom: [-Math.PI / 2, 0, 0],
};

function Book3D({
  book,
  urls,
  targetFace,
}: {
  book: LibraryBook;
  urls: Record<string, string>;
  targetFace: BookFace;
}) {
  const group = useRef<THREE.Group>(null);
  const [textures, setTextures] = useState<Partial<Record<BookFace, THREE.Texture>>>({});

  const height = Math.max(0.24, Math.min(0.46, (book.height_cm ?? 21) / 50));
  const thickness = Math.max(0.035, Math.min(0.14, (book.thickness_cm ?? 4) / 90));
  const width = Math.max(0.16, Math.min(0.3, (book.width_cm ?? 15) / 80));
  const isCover = book.display_mode === 'cover';
  const scaleX = isCover ? width : thickness;
  const scaleZ = isCover ? thickness : width;

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const loaded: Partial<Record<BookFace, THREE.Texture>> = {};
    let alive = true;
    FACE_ORDER.forEach((face) => {
      const url = urls[`${book.id}:${face}`];
      if (!url) return;
      loader.load(
        url,
        (texture) => {
          if (!alive) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          loaded[face] = texture;
          setTextures({ ...loaded });
        },
        undefined,
        () => undefined,
      );
    });
    return () => {
      alive = false;
      Object.values(loaded).forEach((texture) => texture?.dispose());
    };
  }, [book.id, urls]);

  const materials = useMemo(() => {
    const order: BookFace[] = ['cover', 'back_cover', 'top', 'bottom', 'spine', 'edge'];
    return order.map((face) => {
      const texture = textures[face];
      if (texture) return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.78 });
      return new THREE.MeshStandardMaterial({ color: FALLBACK_COLORS[face], roughness: 0.85 });
    });
  }, [textures]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  const target = ROTATIONS[targetFace];
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.rotation.x += (target[0] - g.rotation.x) * 0.12;
    g.rotation.y += (target[1] - g.rotation.y) * 0.12;
    g.rotation.z += (target[2] - g.rotation.z) * 0.12;
  });

  return (
    <group ref={group} rotation={[0, -0.5, 0]}>
      <mesh castShadow receiveShadow scale={[scaleX, height, scaleZ]} material={materials}>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, -height / 2 - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[scaleX * 1.6, scaleZ * 1.6]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.1} depthWrite={false} />
      </mesh>
    </group>
  );
}

function useDominantColor(url: string | undefined): string {
  const [color, setColor] = useState('#C98C6A');
  useEffect(() => {
    if (!url) {
      setColor('#C98C6A');
      return;
    }
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 100) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
        if (count > 0) {
          const toHex = (v: number) => Math.round(v / count).toString(16).padStart(2, '0');
          setColor(`#${toHex(r)}${toHex(g)}${toHex(b)}`);
        }
      } catch {
        setColor('#C98C6A');
      }
    };
    img.onerror = () => alive && setColor('#C98C6A');
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return color;
}

export function BookInspector3D({ book, onClose, onScanFace }: Props) {
  const [tab, setTab] = useState<Tab>('caras');
  const [targetFace, setTargetFace] = useState<BookFace>('cover');
  const [notes, setNotes] = useState(book.notes);
  const [saveState, setSaveState] = useState<'guardado' | 'guardando'>('guardado');
  const [showHighlightForm, setShowHighlightForm] = useState(false);
  const [editingHighlight, setEditingHighlight] = useState<BookHighlight | null>(null);

  const books = useLibraryStore((s) => s.books);
  const faceUrls = useLibraryStore((s) => s.faceUrls);
  const highlights = useLibraryStore((s) => s.highlights);
  const updateBook = useLibraryStore((s) => s.updateBook);
  const updateBookFace = useLibraryStore((s) => s.updateBookFace);
  const deleteBook = useLibraryStore((s) => s.deleteBook);
  const addHighlight = useLibraryStore((s) => s.addHighlight);
  const updateHighlight = useLibraryStore((s) => s.updateHighlight);
  const deleteHighlight = useLibraryStore((s) => s.deleteHighlight);

  const current = books.find((item) => item.id === book.id) ?? book;
  const glow = useDominantColor(faceUrls[`${current.id}:cover`] ?? faceUrls[`${current.id}:spine`]);
  const bookHighlights = useMemo(
    () => highlights.filter((h) => h.book_id === current.id).sort((a, b) => a.page_number - b.page_number),
    [highlights, current.id],
  );

  useEffect(() => {
    setNotes(current.notes);
  }, [current.notes]);

  useEffect(() => {
    if (notes === current.notes) return;
    setSaveState('guardando');
    const timer = window.setTimeout(() => {
      void updateBook(current.id, { notes });
      setSaveState('guardado');
    }, 650);
    return () => window.clearTimeout(timer);
  }, [notes, current.notes, current.id, updateBook]);

  const selectFace = useCallback((face: BookFace) => {
    setTargetFace(face);
    setTab('caras');
  }, []);

  const removeFace = useCallback(
    (face: BookFace) => {
      void updateBookFace(current.id, face, null);
    },
    [current.id, updateBookFace],
  );

  const pickFromGallery = useCallback(
    (face: BookFace, file: File | undefined) => {
      if (file) void updateBookFace(current.id, face, file);
    },
    [current.id, updateBookFace],
  );

  const handleDelete = useCallback(async () => {
    if (!window.confirm('¿Eliminar este libro y todas sus fotos y fragmentos?')) return;
    await deleteBook(current.id);
    onClose();
  }, [current.id, deleteBook, onClose]);

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#11131B] text-[#3E3440]">
      <div
        className="absolute inset-0 blur-3xl"
        style={{
          background: `radial-gradient(circle at 50% 32%, ${glow}CC 0%, ${glow}55 38%, #11131B 78%)`,
        }}
      />
      <div className="absolute inset-0 bg-black/20" />

      <div className="relative flex h-full flex-col">
        <div className="flex items-center gap-2 px-3 pt-safe">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] items-center gap-1 rounded-2xl bg-black/35 px-3 text-sm font-semibold text-white"
          >
            <ChevronLeft size={18} /> Volver
          </button>
          <div className="ml-auto rounded-full bg-black/35 px-3 py-2 text-xs text-white/80">
            {FACE_LABELS[targetFace]}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-black/35 text-white"
            aria-label="Cerrar libro"
          >
            <X size={19} />
          </button>
        </div>

        <div className="relative min-h-0 flex-1" style={{ height: '42dvh' }}>
          <Canvas
            shadows
            dpr={[1, 1.6]}
            camera={{ fov: 32, position: [0, 0.4, 3.4], near: 0.1, far: 30 }}
            gl={{ antialias: true, alpha: true }}
            style={{ width: '100%', height: '100%' }}
          >
            <ambientLight intensity={0.9} />
            <hemisphereLight args={['#FFF4E4', '#6B5A55', 0.6]} />
            <directionalLight position={[3, 5, 4]} intensity={1.25} castShadow />
            <Book3D book={current} urls={faceUrls} targetFace={targetFace} />
            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.1}
              enablePan={false}
              minDistance={2.2}
              maxDistance={6}
            />
          </Canvas>
        </div>

        <div className="relative -mt-2 rounded-t-3xl bg-white/96 px-4 pb-2 pt-3 shadow-2xl backdrop-blur">
          <div className="text-center">
            <h2 className="truncate text-lg font-bold text-[#4A3846]">{current.title}</h2>
            <p className="truncate text-sm text-[#7B6875]">{current.author}</p>
            <p className="mt-0.5 text-xs text-[#9A8793]">
              {current.page_count ? `${current.page_count} páginas` : 'Sin páginas cargadas'}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {(Object.keys(STATUS_LABELS) as BookStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => void updateBook(current.id, { status })}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                  current.status === status
                    ? 'bg-[#2F6F6A] text-white'
                    : 'bg-[#F4EFF3] text-[#6E5C69]'
                }`}
              >
                {STATUS_LABELS[status]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void updateBook(current.id, { display_mode: 'spine' })}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold ${
                current.display_mode === 'spine' ? 'bg-[#D98C50] text-white' : 'bg-[#F4EFF3] text-[#6E5C69]'
              }`}
            >
              De lomo
            </button>
            <button
              type="button"
              onClick={() => void updateBook(current.id, { display_mode: 'cover' })}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold ${
                current.display_mode === 'cover' ? 'bg-[#D98C50] text-white' : 'bg-[#F4EFF3] text-[#6E5C69]'
              }`}
            >
              De frente
            </button>
          </div>

          <div className="mt-3 flex items-center justify-around border-t border-[#EFE6EE] pt-2">
            {(
              [
                ['caras', 'Caras 3D', Layers3],
                ['notas', 'Notas', StickyNote],
                ['fragmentos', 'Fragmentos', Pencil],
                ['ajustes', 'Ajustes', Settings2],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`flex min-h-[48px] min-w-[70px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold ${
                  tab === value ? 'bg-[#E8F7F5] text-[#2F6F6A]' : 'text-[#8A7A86]'
                }`}
              >
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-safe relative max-h-[38dvh] min-h-[24dvh] overflow-y-auto bg-white px-4 pb-4 pt-3">
          {tab === 'caras' && (
            <div className="grid grid-cols-3 gap-2">
              {FACE_ORDER.map((face) => {
                const url = faceUrls[`${current.id}:${face}`];
                const hasPhoto = Boolean(current[FACE_FIELDS[face]]) || Boolean(url);
                return (
                  <div key={face} className="rounded-2xl border border-[#EFE6EE] bg-[#FCFAFC] p-2">
                    <button
                      type="button"
                      onClick={() => selectFace(face)}
                      className="relative mb-2 flex h-20 w-full items-center justify-center overflow-hidden rounded-xl"
                      style={{ backgroundColor: FALLBACK_COLORS[face] }}
                    >
                      {url ? (
                        <img src={url} alt={FACE_LABELS[face]} className="h-full w-full object-cover" />
                      ) : (
                        <span className="px-1 text-center text-[11px] font-semibold text-white/90">
                          {FACE_LABELS[face]}
                        </span>
                      )}
                      {hasPhoto && (
                        <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#4CAF7D] text-white">
                          <Check size={14} />
                        </span>
                      )}
                    </button>
                    <p className="mb-1 truncate text-center text-[11px] font-semibold text-[#6E5C69]">
                      {FACE_LABELS[face]}
                    </p>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          selectFace(face);
                          onScanFace(face);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F7F5] text-[#2F6F6A]"
                        aria-label={`Escanear ${FACE_LABELS[face]}`}
                      >
                        <Camera size={16} />
                      </button>
                      <label className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#F7F1F6] text-[#8A6F80]">
                        <ImagePlus size={16} />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => pickFromGallery(face, e.target.files?.[0])}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeFace(face)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF0F3] text-[#B85C6A]"
                        aria-label={`Quitar foto de ${FACE_LABELS[face]}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'notas' && (
            <div className="space-y-3">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={5}
                placeholder="Anotaciones y observaciones generales del libro…"
                className="w-full rounded-2xl border border-[#EFE6EE] bg-[#FCFAFC] p-3 text-sm outline-none focus:border-[#92E9E3]"
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#8A7A86]">
                  {saveState === 'guardando' ? 'Guardando…' : 'Guardado'}
                </p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => void updateBook(current.id, { rating: star })}
                      className="p-1"
                      aria-label={`${star} estrellas`}
                    >
                      <Star
                        size={24}
                        className={
                          (current.rating ?? 0) >= star
                            ? 'fill-[#FFD84D] text-[#FFD84D]'
                            : 'text-[#D9CFD8]'
                        }
                      />
                    </button>
                  ))}
                </div>
              </div>
              <label className="block text-xs font-semibold text-[#8A7A86]">
                Página actual
                <input
                  type="number"
                  min={0}
                  value={current.current_page ?? ''}
                  onChange={(e) =>
                    void updateBook(current.id, {
                      current_page: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                />
              </label>
            </div>
          )}

          {tab === 'fragmentos' && (
            <div className="space-y-3">
              {!showHighlightForm && !editingHighlight && (
                <button
                  type="button"
                  onClick={() => setShowHighlightForm(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2F6F6A] text-sm font-semibold text-white"
                >
                  <Plus size={18} /> Agregar fragmento
                </button>
              )}
              {(showHighlightForm || editingHighlight) && (
                <HighlightForm
                  initial={editingHighlight}
                  onCancel={() => {
                    setShowHighlightForm(false);
                    setEditingHighlight(null);
                  }}
                  onSave={async (values) => {
                    if (editingHighlight) await updateHighlight(editingHighlight.id, values);
                    else
                      await addHighlight({
                        book_id: current.id,
                        page_number: values.page_number ?? 1,
                        page_end: values.page_end ?? null,
                        excerpt: values.excerpt ?? '',
                        observation: values.observation ?? '',
                      });
                    setShowHighlightForm(false);
                    setEditingHighlight(null);
                  }}
                />
              )}
              {bookHighlights.map((highlight) => (
                <div key={highlight.id} className="rounded-2xl border border-[#EFE6EE] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#2F6F6A]">
                      {highlight.page_number}
                      {highlight.page_end ? `–${highlight.page_end}` : ''}
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingHighlight(highlight)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F7F1F6] text-[#8A6F80]"
                        aria-label="Editar fragmento"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteHighlight(highlight.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF0F3] text-[#B85C6A]"
                        aria-label="Eliminar fragmento"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-[#4A3846]">«{highlight.excerpt}»</p>
                  {highlight.observation && (
                    <p className="mt-1 text-xs text-[#8A7A86]">{highlight.observation}</p>
                  )}
                </div>
              ))}
              {bookHighlights.length === 0 && !showHighlightForm && (
                <p className="text-center text-sm text-[#9A8793]">Todavía no guardaste fragmentos.</p>
              )}
            </div>
          )}

          {tab === 'ajustes' && (
            <div className="space-y-3">
              <Field label="Título">
                <input
                  value={current.title}
                  onChange={(e) => void updateBook(current.id, { title: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                />
              </Field>
              <Field label="Autor">
                <input
                  value={current.author}
                  onChange={(e) => void updateBook(current.id, { author: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Total de páginas">
                  <input
                    type="number"
                    min={0}
                    value={current.page_count ?? ''}
                    onChange={(e) =>
                      void updateBook(current.id, {
                        page_count: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                  />
                </Field>
                <Field label="Posición en estante">
                  <input
                    type="number"
                    value={current.shelf_position}
                    onChange={(e) =>
                      void updateBook(current.id, { shelf_position: Number(e.target.value) })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                  />
                </Field>
                <Field label="Alto (cm)">
                  <input
                    type="number"
                    step="0.1"
                    value={current.height_cm ?? ''}
                    onChange={(e) =>
                      void updateBook(current.id, {
                        height_cm: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                  />
                </Field>
                <Field label="Grosor (cm)">
                  <input
                    type="number"
                    step="0.1"
                    value={current.thickness_cm ?? ''}
                    onChange={(e) =>
                      void updateBook(current.id, {
                        thickness_cm: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                  />
                </Field>
                <Field label="Ancho (cm)">
                  <input
                    type="number"
                    step="0.1"
                    value={current.width_cm ?? ''}
                    onChange={(e) =>
                      void updateBook(current.id, {
                        width_cm: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                  />
                </Field>
              </div>
              <Field label="Modelo propio (.glb / .gltf) — opcional">
                <input
                  value={current.model_path ?? ''}
                  onChange={(e) =>
                    void updateBook(current.id, { model_path: e.target.value || null })
                  }
                  placeholder="ruta/en/book-assets/modelo.glb"
                  className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
                />
              </Field>
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFF0F3] font-semibold text-[#B85C6A]"
              >
                <Trash2 size={18} /> Eliminar libro
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-[#8A7A86]">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function HighlightForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: BookHighlight | null;
  onCancel: () => void;
  onSave: (values: Partial<BookHighlight>) => Promise<void>;
}) {
  const [pageNumber, setPageNumber] = useState(String(initial?.page_number ?? ''));
  const [pageEnd, setPageEnd] = useState(initial?.page_end ? String(initial.page_end) : '');
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? '');
  const [observation, setObservation] = useState(initial?.observation ?? '');
  const [saving, setSaving] = useState(false);
  const valid = pageNumber.trim() !== '' && excerpt.trim() !== '';

  return (
    <div className="space-y-2 rounded-2xl border border-[#DCCCDC] bg-[#FCFAFC] p-3">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Página">
          <input
            type="number"
            min={1}
            value={pageNumber}
            onChange={(e) => setPageNumber(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
          />
        </Field>
        <Field label="Hasta página (opcional)">
          <input
            type="number"
            min={1}
            value={pageEnd}
            onChange={(e) => setPageEnd(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#EFE6EE] px-3"
          />
        </Field>
      </div>
      <Field label="Trozo / cita que te gustó">
        <textarea
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-[#EFE6EE] p-2 text-sm"
        />
      </Field>
      <Field label="Anotación sobre el trozo (opcional)">
        <textarea
          value={observation}
          onChange={(e) => setObservation(e.target.value)}
          rows={2}
          className="w-full rounded-xl border border-[#EFE6EE] p-2 text-sm"
        />
      </Field>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] flex-1 rounded-xl bg-[#F4EFF3] text-sm font-semibold text-[#6E5C69]"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!valid || saving}
          onClick={async () => {
            setSaving(true);
            await onSave({
              page_number: Number(pageNumber),
              page_end: pageEnd ? Number(pageEnd) : null,
              excerpt: excerpt.trim(),
              observation: observation.trim(),
            });
            setSaving(false);
          }}
          className="min-h-[44px] flex-1 rounded-xl bg-[#2F6F6A] text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  );
}
