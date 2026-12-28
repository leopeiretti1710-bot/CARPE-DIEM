const fs=require('fs');
const s = `import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Flashlight, Image as ImageIcon, RefreshCw, X } from 'lucide-react';
import { FACE_ASPECTS, FACE_LABELS, type BookFace } from '../../data/library';
import { defaultQuadForAspect, detectBookQuad, quadSimilarity, quadToAspectRatio, warpPerspective, type Quad } from '../../lib/perspective';

type Props = {
  face: BookFace;
  onClose: () => void;
  onCapture: (blob: Blob) => Promise<void> | void;
  onCaptureAndIdentify?: (blob: Blob) => Promise<void> | void;
};

type Phase = 'captura' | 'ajuste';

const CORNER_COLORS = ['#FFD84D', '#FFD84D', '#FFD84D', '#FFD84D'];

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const tryType = (type: string) => {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) resolve(blob);
          else if (type === 'image/webp') tryType('image/jpeg');
          else reject(new Error('No se pudo comprimir la imagen capturada.'));
        },
        type,
        0.82,
      );
    };
    tryType('image/webp');
  });
}

async function prepareImageBlob(blob: Blob, quad: Quad, ratio: number): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('No se pudo abrir la imagen.'));
      image.src = url;
    });
    const base = Math.max(img.naturalWidth, img.naturalHeight);
    const targetWidth = ratio >= 1 ? 1400 : Math.max(480, Math.round(1400 * ratio));
    const targetHeight = ratio >= 1 ? Math.max(480, Math.round(1400 / ratio)) : 1400;
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(targetWidth, targetHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(targetWidth * scale);
    canvas.height = Math.round(targetHeight * scale);
    warpPerspective(img, quad, canvas);
    void base;
    return await canvasToBlob(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function BookFaceScanner({ face, onClose, onCapture, onCaptureAndIdentify }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cropAreaRef = useRef<HTMLDivElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const [phase, setPhase] = useState<Phase>('captura');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 1000, height: 1400 });
  const [viewSize, setViewSize] = useState({ width: 320, height: 440 });
  const [quad, setQuad] = useState<Quad | null>(null);
  const [activeCorner, setActiveCorner] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [sourceMode, setSourceMode] = useState<'camera' | 'file'>('camera');
  const [captureMode, setCaptureMode] = useState<'manual' | 'auto'>('manual');
  const [liveQuad, setLiveQuad] = useState<Quad | null>(null);
  const [autoLock, setAutoLock] = useState(false);
  const [flyRect, setFlyRect] = useState<{ src: string; from: DOMRect; to: { x: number; y: number; w: number; h: number } } | null>(null);
  const stableSinceRef = useRef<number | null>(null);
  const lastLiveQuadRef = useRef<Quad | null>(null);
  const autoCaptureRef = useRef(false);

  const aspect = FACE_ASPECTS[face];
  const label = FACE_LABELS[face];

  const stopCamera = useCallback(() => {
    setStream((current) => {
      current?.getTracks().forEach((track) => track.stop());
      return null;
    });
    setTorch(false);
    setTorchSupported(false);
    setReady(false);
    setLiveQuad(null);
    setAutoLock(false);
    stableSinceRef.current = null;
    lastLiveQuadRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSourceMode('file');
      setError('Este dispositivo no permite abrir la cámara acá. Podés subir una foto desde tu galería.');
      return;
    }
    setError(null);
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 2560 } },
        audio: false,
      });
      const track = next.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorchSupported(!!caps.torch);
      setStream(next);
      setSourceMode('camera');
      if (videoRef.current) {
        videoRef.current.srcObject = next;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setSourceMode('file');
      setError('No pudimos abrir la cámara. Revisá permisos o subí una foto.');
    }
  }, []);

  useEffect(() => {
    void startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  useEffect(() => {
    const update = () => {
      const w = Math.min(window.innerWidth - 32, 560);
      const h = Math.min(window.innerHeight * 0.56, w / Math.min(aspect, 0.95));
      setViewSize({ width: Math.max(260, w), height: Math.max(280, h) });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [aspect]);

  const toDisplayQuad = useCallback(
    (q: Quad): Quad => {
      const sx = viewSize.width / imageSize.width;
      const sy = viewSize.height / imageSize.height;
      return q.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
    },
    [imageSize.height, imageSize.width, viewSize.height, viewSize.width],
  );

  const fromDisplayPoint = useCallback(
    (x: number, y: number) => {
      const sx = imageSize.width / viewSize.width;
      const sy = imageSize.height / viewSize.height;
      return { x: Math.max(0, Math.min(imageSize.width, x * sx)), y: Math.max(0, Math.min(imageSize.height, y * sy)) };
    },
    [imageSize.height, imageSize.width, viewSize.height, viewSize.width],
  );

  const displayQuad = useMemo(() => (quad ? toDisplayQuad(quad) : defaultQuadForAspect(viewSize.width, viewSize.height, aspect)), [aspect, quad, toDisplayQuad, viewSize.height, viewSize.width]);

  const liveDisplayQuad = useMemo(() => {
    if (!liveQuad || !videoRef.current) return null;
    const vw = videoRef.current.videoWidth || imageSize.width;
    const vh = videoRef.current.videoHeight || imageSize.height;
    const sx = viewSize.width / vw;
    const sy = viewSize.height / vh;
    return liveQuad.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
  }, [imageSize.height, imageSize.width, liveQuad, viewSize.height, viewSize.width]);

  const polygonPoints = displayQuad.map((p) => \`\${p.x},\${p.y}\`).join(' ');
  const livePoints = liveDisplayQuad?.map((p) => \`\${p.x},\${p.y}\`).join(' ');

  const captureFrameToQuad = useCallback((sourceQuad?: Quad | null) => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const detected = sourceQuad ?? detectBookQuad(canvas, { targetAspect: aspect })?.quad ?? defaultQuadForAspect(canvas.width, canvas.height, aspect);
    setCaptured(dataUrl);
    setImageSize({ width: canvas.width, height: canvas.height });
    setQuad(detected);
    setPhase('ajuste');
    stopCamera();
  }, [aspect, stopCamera]);

  const onShoot = useCallback(() => {
    captureFrameToQuad(liveQuad);
  }, [captureFrameToQuad, liveQuad]);

  // Auto-detect loop (video frames)
  useEffect(() => {
    if (phase !== 'captura' || sourceMode !== 'camera' || captureMode !== 'auto' || !ready) return;
    let raf = 0;
    let lastRun = 0;
    const tick = (t: number) => {
      raf = window.requestAnimationFrame(tick);
      if (busy || autoCaptureRef.current) return;
      if (t - lastRun < 220) return;
      lastRun = t;
      const video = videoRef.current;
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
      const det = detectBookQuad(video, { targetAspect: aspect, downscale: 260 });
      if (!det) {
        stableSinceRef.current = null;
        lastLiveQuadRef.current = null;
        setAutoLock(false);
        setLiveQuad(null);
        return;
      }
      const prev = lastLiveQuadRef.current;
      const stable = prev ? quadSimilarity(prev, det.quad) < Math.max(8, video.videoWidth * 0.012) : false;
      if (stable) {
        if (stableSinceRef.current == null) stableSinceRef.current = performance.now();
      } else {
        stableSinceRef.current = performance.now();
      }
      lastLiveQuadRef.current = det.quad;
      setLiveQuad(det.quad);
      const locked = stableSinceRef.current != null && performance.now() - stableSinceRef.current > 500 && det.score > 0.35;
      setAutoLock(locked);
      if (locked && !autoCaptureRef.current) {
        autoCaptureRef.current = true;
        window.setTimeout(() => {
          captureFrameToQuad(det.quad);
          autoCaptureRef.current = false;
        }, 140);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [aspect, busy, captureMode, captureFrameToQuad, phase, ready, sourceMode]);

  const onPickFile = useCallback(async (file: File | null) => {
    if (!file) return;
    setError(null);
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('No se pudo abrir la imagen.'));
      image.src = url;
    }).catch((e: Error) => {
      setError(e.message);
      return null;
    });
    if (!img) { URL.revokeObjectURL(url); return; }
    // keep object URL for preview (revoked on retake/close via captured state change effect not needed; use dataURL)
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) { URL.revokeObjectURL(url); return; }
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const detected = detectBookQuad(canvas, { targetAspect: aspect })?.quad ?? defaultQuadForAspect(img.naturalWidth, img.naturalHeight, aspect);
    setCaptured(dataUrl);
    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
    setQuad(detected);
    setPhase('ajuste');
    stopCamera();
  }, [aspect, stopCamera]);

  const updateCorner = useCallback((index: number, clientX: number, clientY: number) => {
    const box = cropAreaRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = Math.max(0, Math.min(viewSize.width, clientX - box.left));
    const y = Math.max(0, Math.min(viewSize.height, clientY - box.top));
    const imgPoint = fromDisplayPoint(x, y);
    setQuad((current) => {
      const base = current ?? defaultQuadForAspect(imageSize.width, imageSize.height, aspect);
      const next = [...base] as Quad;
      next[index] = imgPoint;
      return next;
    });
  }, [aspect, fromDisplayPoint, imageSize.height, imageSize.width, viewSize.height, viewSize.width]);

  const onPointerDownCorner = (index: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setActiveCorner(index);
  };
  const onPointerMoveCorner = (index: number) => (e: React.PointerEvent) => {
    if (activeCorner !== index) return;
    updateCorner(index, e.clientX, e.clientY);
  };
  const onPointerUpCorner = () => setActiveCorner(null);

  const handleConfirm = useCallback(async () => {
    if (!captured || !quad) return;
    setBusy(true);
    setError(null);
    try {
      const srcQuad = quad;
      const ratio = quadToAspectRatio(srcQuad) || aspect;
      const response = await fetch(captured);
      const inputBlob = await response.blob();
      const prepared = await prepareImageBlob(inputBlob, srcQuad, ratio);

      // fly-to-3D animation (best effort) before closing
      const from = cropAreaRef.current?.getBoundingClientRect();
      const target = document.querySelector('[data-book-face-target=\"' + face + '\"]') as HTMLElement | null;
      const toRect = target?.getBoundingClientRect();
      if (from && toRect) {
        setFlyRect({ src: captured, from, to: { x: toRect.left, y: toRect.top, w: toRect.width, h: toRect.height } });
        await new Promise((r) => window.setTimeout(r, 560));
        setFlyRect(null);
      }

      if (face === 'spine' && onCaptureAndIdentify) {
        void onCaptureAndIdentify(prepared);
      } else {
        void onCapture(prepared);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setBusy(false);
    }
  }, [aspect, captured, face, onCapture, onCaptureAndIdentify, onClose, quad]);

  const retake = useCallback(() => {
    setCaptured(null);
    setQuad(null);
    setPhase('captura');
    setError(null);
    setAutoLock(false);
    autoCaptureRef.current = false;
    void startCamera();
  }, [startCamera]);

  const activePoint = activeCorner !== null ? displayQuad[activeCorner] : null;
  const zoom = 2.2;
  const previewW = 132;
  const previewH = 132;

  return (
    <div className=\"fixed inset-0 z-[95] bg-black/90 text-white\" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className=\"mx-auto flex h-[100dvh] w-full max-w-3xl flex-col px-4 pb-4 pt-3\">
        <div className=\"mb-3 flex items-center justify-between gap-3\">
          <button type=\"button\" onClick={onClose} className=\"flex h-11 w-11 items-center justify-center rounded-full bg-white/10\" aria-label=\"Cerrar\">
            <X size={22} />
          </button>
          <div className=\"text-center\">
            <p className=\"text-[11px] uppercase tracking-[0.18em] text-white/60\">Escanear cara</p>
            <p className=\"text-base font-semibold\">{label}</p>
          </div>
          <button
            type=\"button\"
            onClick={() => { if (torchSupported) { const next=!torch; setTorch(next); const track = stream?.getVideoTracks()[0]; void (track as any)?.applyConstraints?.({ advanced: [{ torch: next }] }).catch(()=>{}); } }}
            className={\`flex h-11 w-11 items-center justify-center rounded-full \${torch ? 'bg-amber-300 text-amber-950' : 'bg-white/10 text-white'} \${!torchSupported ? 'opacity-40' : ''}\`}
            aria-label=\"Linterna\"
            disabled={!torchSupported}
            title={torchSupported ? 'Linterna' : 'Linterna no disponible'}
          >
            <Flashlight size={20} />
          </button>
        </div>

        <div className=\"flex items-center justify-center gap-2 pb-3\">
          <button type=\"button\" onClick={() => setCaptureMode('manual')} className={\`min-h-[44px] rounded-full px-4 text-sm font-semibold \${captureMode==='manual' ? 'bg-white text-stone-900' : 'bg-white/10 text-white/85'}\`}>Manual</button>
          <button type=\"button\" onClick={() => setCaptureMode('auto')} className={\`min-h-[44px] rounded-full px-4 text-sm font-semibold \${captureMode==='auto' ? 'bg-emerald-300 text-emerald-950' : 'bg-white/10 text-white/85'}\`}>Auto</button>
          {captureMode === 'auto' && <span className={\`ml-1 rounded-full px-3 py-1 text-[11px] \${autoLock ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-white/70'}\`}>{autoLock ? 'Contorno detectado' : 'Buscando contorno…'}</span>}
        </div>

        <div className=\"relative mx-auto flex w-full max-w-[620px] flex-1 items-center justify-center overflow-hidden rounded-[28px] bg-[#14110F]\">
          {phase === 'captura' ? (
            <>
              {sourceMode === 'camera' ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => setReady(true)}
                  className=\"absolute inset-0 h-full w-full object-cover\"
                />
              ) : (
                <div className=\"flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center text-white/80\">
                  <ImageIcon size={42} />
                  <p className=\"max-w-xs text-sm\">Subí una foto nítida de la cara <strong>{label.toLowerCase()}</strong>.</p>
                  <label className=\"inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-stone-900\">
                    <Camera size={18} /> Elegir foto
                    <input type=\"file\" accept=\"image/*\" capture=\"environment\" className=\"hidden\" onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)} />
                  </label>
                </div>
              )}

              <div className=\"pointer-events-none absolute inset-0 flex items-center justify-center p-4\">
                <div className=\"relative\" style={{ width: viewSize.width, height: viewSize.height }}>
                  <svg className=\"absolute inset-0 h-full w-full overflow-visible\">
                    <defs>
                      <mask id=\"scan-mask\">
                        <rect x=\"0\" y=\"0\" width=\"100%\" height=\"100%\" fill=\"white\" />
                        <polygon points={polygonPoints} fill=\"black\" />
                      </mask>
                    </defs>
                    <rect x=\"0\" y=\"0\" width=\"100%\" height=\"100%\" fill=\"rgba(0,0,0,0.38)\" mask=\"url(#scan-mask)\" />
                    {livePoints && captureMode === 'auto' && (
                      <polygon points={livePoints} fill={autoLock ? 'rgba(74,222,128,0.10)' : 'rgba(255,216,77,0.06)'} stroke={autoLock ? '#86EFAC' : '#FFD84D'} strokeWidth={autoLock ? '3' : '2'} strokeDasharray={autoLock ? '0' : '10 8'} />
                    )}
                    {!livePoints && (
                      <polygon points={polygonPoints} fill=\"rgba(255,216,77,0.05)\" stroke=\"#FFD84D\" strokeWidth=\"2.5\" strokeDasharray=\"8 8\" />
                    )}
                  </svg>
                </div>
              </div>

              <div className=\"pointer-events-none absolute bottom-4 left-0 right-0 text-center text-sm text-white/85\">
                {sourceMode === 'camera' ? (captureMode === 'auto' ? (autoLock ? 'Manteniendo contorno…' : 'Alineá la cara dentro del marco') : 'Alineá la cara dentro del marco') : 'Después vas a poder ajustar las esquinas'}
              </div>
            </>
          ) : (
            <div className=\"relative flex h-full w-full items-center justify-center p-4\">
              {captured && (
                <div ref={cropAreaRef} className=\"relative overflow-hidden rounded-xl shadow-2xl\" style={{ width: viewSize.width, height: viewSize.height, touchAction: 'none' }}>
                  <img src={captured} alt=\"Captura\" className=\"absolute inset-0 h-full w-full select-none object-fill\" draggable={false} />
                  <svg className=\"pointer-events-none absolute inset-0 h-full w-full overflow-visible\">
                    <defs>
                      <mask id=\"crop-mask\">
                        <rect x=\"0\" y=\"0\" width=\"100%\" height=\"100%\" fill=\"white\" />
                        <polygon points={polygonPoints} fill=\"black\" />
                      </mask>
                    </defs>
                    <rect x=\"0\" y=\"0\" width=\"100%\" height=\"100%\" fill=\"rgba(0,0,0,0.42)\" mask=\"url(#crop-mask)\" />
                    <polygon points={polygonPoints} fill=\"rgba(255,216,77,0.05)\" stroke=\"#FFD84D\" strokeWidth=\"2.5\" />
                    {displayQuad.map((p, i) => {
                      const next = displayQuad[(i + 1) % 4];
                      return <line key={i} x1={p.x} y1={p.y} x2={next.x} y2={next.y} stroke={CORNER_COLORS[i]} strokeWidth=\"2.5\" />;
                    })}
                  </svg>
                  {displayQuad.map((p, index) => (
                    <button
                      key={index}
                      type=\"button\"
                      className=\"absolute -translate-x-1/2 -translate-y-1/2\"
                      style={{ left: p.x, top: p.y, width: 44, height: 44 }}
                      onPointerDown={onPointerDownCorner(index)}
                      onPointerMove={onPointerMoveCorner(index)}
                      onPointerUp={onPointerUpCorner}
                      onPointerCancel={onPointerUpCorner}
                      aria-label={\`Esquina \${index + 1}\`}
                    >
                      <span className=\"absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#FFD84D] bg-[#FFD84D]/20 shadow-[0_0_0_2px_rgba(0,0,0,0.35)]\" />
                      <span className=\"absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFD84D]\" />
                    </button>
                  ))}

                  {activePoint && captured && (
                    <div className=\"pointer-events-none absolute z-20 overflow-hidden rounded-full border-2 border-white shadow-2xl\" style={{ width: previewW, height: previewH, left: activePoint.x - previewW / 2, top: Math.max(-previewH - 16, activePoint.y - previewH - 28), backgroundColor: '#111' }}>
                      <div className=\"absolute inset-0\" style={{ backgroundImage: \`url(\${captured})\`, backgroundRepeat: 'no-repeat', backgroundSize: \`\${viewSize.width * zoom}px \${viewSize.height * zoom}px\`, backgroundPosition: \`\${-activePoint.x * zoom + previewW / 2}px \${-activePoint.y * zoom + previewH / 2}px\` }} />
                      <div className=\"absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/80\" />
                      <div className=\"absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/80\" />
                      <div className=\"absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40 bg-[#FFD84D]\" />
                    </div>
                  )}
                </div>
              )}
              <p className=\"pointer-events-none absolute bottom-4 left-0 right-0 px-6 text-center text-sm text-white/85\">
                Arrastrá las esquinas amarillas. La lupa te ayuda a apuntar fino.
              </p>
            </div>
          )}
        </div>

        {error && <p className=\"mx-auto mt-3 max-w-[620px] rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100\">{error}</p>}

        <div className=\"mx-auto mt-4 flex w-full max-w-[620px] items-center justify-center gap-3\">
          {phase === 'captura' ? (
            <>
              <label className=\"flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium text-white\">
                <ImageIcon size={18} /> Galería
                <input type=\"file\" accept=\"image/*\" className=\"hidden\" onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)} />
              </label>
              <button type=\"button\" onClick={onShoot} disabled={sourceMode !== 'camera' || !ready} className=\"flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white/35 bg-white text-stone-900 disabled:opacity-40\" aria-label=\"Capturar\">
                <Camera size={28} />
              </button>
              <div className=\"min-w-[96px] text-center text-xs text-white/60\">{ready ? (captureMode === 'auto' ? 'Auto activo' : 'Listo') : sourceMode === 'camera' ? 'Iniciando…' : 'Modo foto'}</div>
            </>
          ) : (
            <>
              <button type=\"button\" onClick={retake} className=\"flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium text-white\">
                <RefreshCw size={18} /> Repetir
              </button>
              <button ref={confirmRef} type=\"button\" onClick={() => void handleConfirm()} disabled={busy || !quad} className=\"flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#7FB59A] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50\">
                <Check size={18} /> {busy ? 'Procesando…' : 'Confirmar'}
              </button>
            </>
          )}
        </div>
      </div>

      {flyRect && (
        <div className=\"pointer-events-none fixed inset-0 z-[120]\">
          <img
            src={flyRect.src}
            alt=\"\"
            className=\"absolute rounded-md shadow-2xl\"
            style={{
              left: flyRect.from.left,
              top: flyRect.from.top,
              width: flyRect.from.width,
              height: flyRect.from.height,
              transition: 'all 560ms cubic-bezier(.2,.8,.2,1)',
              transform: 'translate(0,0) scale(1)',
              animation: 'none',
            }}
            ref={(el) => {
              if (!el) return;
              requestAnimationFrame(() => {
                const dx = flyRect.to.x - flyRect.from.left + (flyRect.to.w - flyRect.from.width) / 2;
                const dy = flyRect.to.y - flyRect.from.top + (flyRect.to.h - flyRect.from.height) / 2;
                const sx = Math.max(0.08, flyRect.to.w / flyRect.from.width);
                const sy = Math.max(0.08, flyRect.to.h / flyRect.from.height);
                el.style.transform = \`translate(\${dx}px,\${dy}px) scale(\${Math.min(sx, sy)})\`;
                el.style.opacity = '0.35';
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
`;
fs.writeFileSync('src/components/library/BookFaceScanner.tsx', s);
console.log('ok');
