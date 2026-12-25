import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Flashlight, Image as ImageIcon, RefreshCw, X } from 'lucide-react';
import { FACE_ASPECTS, FACE_LABELS, type BookFace } from '../../data/library';
import {
  defaultQuadForAspect,
  detectBookQuad,
  quadSimilarity,
  quadToOutputSize,
  warpPerspective,
  type Quad,
} from '../../lib/perspective';

type Props = {
  face: BookFace;
  onClose: () => void;
  onCapture: (blob: Blob) => Promise<void> | void;
  onCaptureAndIdentify?: (blob: Blob) => Promise<void> | void;
};

type Phase = 'captura' | 'ajuste';

const CORNER_COLORS = ['#FFD84D', '#FFD84D', '#FFD84D', '#FFD84D'];
const DET_MAX_SIDE = 180; // lado mayor del canvas offscreen de detección
const LOCK_MS = 700;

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

async function prepareImageBlob(blob: Blob, quad: Quad): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('No se pudo abrir la imagen.'));
      image.src = url;
    });
    const { width: outW, height: outH } = quadToOutputSize(quad, 1024);
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = img.naturalWidth;
    srcCanvas.height = img.naturalHeight;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) throw new Error('No se pudo preparar la imagen.');
    sctx.drawImage(img, 0, 0);
    const canvas = warpPerspective(srcCanvas, quad, outW, outH);
    return await canvasToBlob(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function ensureDetectCanvas(ref: { current: HTMLCanvasElement | null }, vw: number, vh: number): HTMLCanvasElement {
  const scale = Math.min(1, DET_MAX_SIDE / Math.max(vw, vh));
  const w = Math.max(80, Math.round(vw * scale));
  const h = Math.max(80, Math.round(vh * scale));
  if (!ref.current) ref.current = document.createElement('canvas');
  if (ref.current.width !== w || ref.current.height !== h) {
    ref.current.width = w;
    ref.current.height = h;
  }
  return ref.current;
}

export function BookFaceScanner({ face, onClose, onCapture, onCaptureAndIdentify }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const cropAreaRef = useRef<HTMLDivElement | null>(null);
  const detCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>('captura');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 1000, height: 1400 });
  const [frameSize, setFrameSize] = useState({ width: 320, height: 440 });
  const [quad, setQuad] = useState<Quad | null>(null);
  const [activeCorner, setActiveCorner] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [sourceMode, setSourceMode] = useState<'camera' | 'file'>('camera');
  const [captureMode, setCaptureMode] = useState<'auto' | 'manual'>('auto');
  const [liveQuad, setLiveQuad] = useState<Quad | null>(null);
  const [autoLock, setAutoLock] = useState(false);
  const [lockProgress, setLockProgress] = useState(0);
  const [flyRect, setFlyRect] = useState<{ src: string; from: DOMRect; to: { x: number; y: number; w: number; h: number } } | null>(null);
  const stableSinceRef = useRef<number | null>(null);
  const missedReadsRef = useRef(0);
  const lastLiveQuadRef = useRef<Quad | null>(null);
  const autoCaptureRef = useRef(false);

  const aspect = FACE_ASPECTS[face];
  const label = FACE_LABELS[face];

  // Tamaño exacto del marco disponible (sin estirar la imagen ni el video).
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const box = el.getBoundingClientRect();
      setFrameSize({ width: Math.max(120, box.width - 32), height: Math.max(120, box.height - 32) });
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => { ro?.disconnect(); window.removeEventListener('resize', update); };
  }, []);

  // Rectángulo real de la imagen renderizada con object-contain dentro del marco de recorte.
  const cropViewSize = useMemo(() => {
    if (!imageSize.width || !imageSize.height) return frameSize;
    const scale = Math.min(frameSize.width / imageSize.width, frameSize.height / imageSize.height);
    return { width: Math.max(120, imageSize.width * scale), height: Math.max(120, imageSize.height * scale) };
  }, [frameSize, imageSize.height, imageSize.width]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setTorch(false);
    setTorchSupported(false);
    setReady(false);
    setLiveQuad(null);
    setAutoLock(false);
    setLockProgress(0);
    stableSinceRef.current = null;
    lastLiveQuadRef.current = null;
    missedReadsRef.current = 0;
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
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      const track = next.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorchSupported(!!caps.torch);
      streamRef.current = next;
      setStream(next);
      setSourceMode('camera');
    } catch {
      setSourceMode('file');
      setError('No pudimos abrir la cámara. Revisá permisos o subí una foto.');
    }
  }, []);

  useEffect(() => {
    void startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [startCamera]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream || phase !== 'captura' || sourceMode !== 'camera') return;
    video.srcObject = stream;
    void video.play().catch(() => {});
  }, [stream, sourceMode, phase]);

  useEffect(() => {
    if (captureMode === 'manual') {
      setLiveQuad(null);
      setAutoLock(false);
      setLockProgress(0);
    }
  }, [captureMode]);

  const toDisplayQuad = useCallback(
    (q: Quad): Quad => {
      const sx = cropViewSize.width / imageSize.width;
      const sy = cropViewSize.height / imageSize.height;
      return q.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
    },
    [imageSize.height, imageSize.width, cropViewSize.height, cropViewSize.width],
  );

  const fromDisplayPoint = useCallback(
    (x: number, y: number) => {
      const sx = imageSize.width / cropViewSize.width;
      const sy = imageSize.height / cropViewSize.height;
      return { x: Math.max(0, Math.min(imageSize.width, x * sx)), y: Math.max(0, Math.min(imageSize.height, y * sy)) };
    },
    [imageSize.height, imageSize.width, cropViewSize.height, cropViewSize.width],
  );

  const displayQuad = useMemo(() => (quad ? toDisplayQuad(quad) : defaultQuadForAspect(cropViewSize.width, cropViewSize.height, aspect)), [aspect, quad, toDisplayQuad, cropViewSize.height, cropViewSize.width]);

  // Mapeo exacto video -> pantalla respetando object-cover (sin estirar el contorno).
  const liveDisplayQuad = useMemo(() => {
    const video = videoRef.current;
    if (!liveQuad || !video || !video.videoWidth || !video.videoHeight) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const scale = Math.max(frameSize.width / vw, frameSize.height / vh);
    const ox = (frameSize.width - vw * scale) / 2;
    const oy = (frameSize.height - vh * scale) / 2;
    return liveQuad.map((p) => ({ x: ox + p.x * scale, y: oy + p.y * scale })) as Quad;
  }, [liveQuad, frameSize.height, frameSize.width, ready]);

  const guideQuad = useMemo(() => defaultQuadForAspect(frameSize.width, frameSize.height, aspect), [aspect, frameSize.height, frameSize.width]);

  const polygonPoints = displayQuad.map((p) => `${p.x},${p.y}`).join(' ');
  const guidePoints = guideQuad.map((p) => `${p.x},${p.y}`).join(' ');
  const livePoints = liveDisplayQuad?.map((p) => `${p.x},${p.y}`).join(' ');

  const captureFrameToQuad = useCallback((sourceQuad?: Quad | null) => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    // Captura siempre a la resolución real del video, nunca a clientWidth/clientHeight.
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const detected = sourceQuad ?? detectBookQuad(canvas, { targetAspect: aspect, downscale: DET_MAX_SIDE })?.quad ?? defaultQuadForAspect(canvas.width, canvas.height, aspect);
    setCaptured(dataUrl);
    setImageSize({ width: canvas.width, height: canvas.height });
    setQuad(detected);
    setPhase('ajuste');
    autoCaptureRef.current = false;
    stopCamera();
  }, [aspect, stopCamera]);

  const onShoot = useCallback(() => {
    captureFrameToQuad(liveQuad ?? lastLiveQuadRef.current);
  }, [captureFrameToQuad, liveQuad]);

  // Auto: detección en canvas offscreen chico con throttle ~5 Hz (nunca por RAF ni por frame).
  useEffect(() => {
    if (phase !== 'captura' || sourceMode !== 'camera' || captureMode !== 'auto' || !ready || busy || autoCaptureRef.current) return;
    const tick = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;
      const detCanvas = ensureDetectCanvas(detCanvasRef, video.videoWidth, video.videoHeight);
      const dctx = detCanvas.getContext('2d', { willReadFrequently: true });
      if (!dctx) return;
      dctx.drawImage(video, 0, 0, detCanvas.width, detCanvas.height);
      const det = detectBookQuad(detCanvas, { targetAspect: aspect, downscale: DET_MAX_SIDE });
      const sx = video.videoWidth / detCanvas.width;
      const sy = video.videoHeight / detCanvas.height;

      if (det) {
        const found = det.quad.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
        const prev = lastLiveQuadRef.current;
        // Suavizado EMA de las 4 esquinas.
        const smooth = prev
          ? prev.map((p, i) => ({ x: p.x * 0.6 + found[i].x * 0.4, y: p.y * 0.6 + found[i].y * 0.4 })) as Quad
          : found;
        const jump = prev ? quadSimilarity(prev, smooth) : 0;
        if (prev && jump > Math.max(14, video.videoWidth * 0.025)) {
          stableSinceRef.current = performance.now();
        } else if (stableSinceRef.current == null) {
          stableSinceRef.current = performance.now();
        }
        lastLiveQuadRef.current = smooth;
        missedReadsRef.current = 0;
        setLiveQuad(smooth);
        setAutoLock(true);
      } else if (lastLiveQuadRef.current) {
        // Toleramos 1-2 lecturas perdidas antes de reiniciar el lock.
        missedReadsRef.current += 1;
        if (missedReadsRef.current > 2) {
          lastLiveQuadRef.current = null;
          stableSinceRef.current = null;
          setLiveQuad(null);
          setAutoLock(false);
          setLockProgress(0);
        }
      } else {
        stableSinceRef.current = null;
        setAutoLock(false);
        setLockProgress(0);
      }
    };

    const id = window.setInterval(() => {
      tick();
      const since = stableSinceRef.current;
      if (since == null || !lastLiveQuadRef.current) return;
      const progress = Math.min(1, (performance.now() - since) / LOCK_MS);
      setLockProgress(progress);
      if (progress >= 1 && !autoCaptureRef.current) {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          autoCaptureRef.current = true; // detiene el loop antes de capturar
          try {
            captureFrameToQuad(lastLiveQuadRef.current);
          } catch {
            autoCaptureRef.current = false;
            setError('No pudimos capturar automáticamente. Tocá el botón grande para capturar.');
          }
        }
      }
    }, 190);
    return () => window.clearInterval(id);
  }, [aspect, busy, captureFrameToQuad, captureMode, phase, ready, sourceMode]);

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
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) { URL.revokeObjectURL(url); return; }
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const detected = detectBookQuad(canvas, { targetAspect: aspect, downscale: DET_MAX_SIDE })?.quad ?? defaultQuadForAspect(img.naturalWidth, img.naturalHeight, aspect);
    setCaptured(dataUrl);
    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
    setQuad(detected);
    setPhase('ajuste');
    stopCamera();
  }, [aspect, stopCamera]);

  const updateCorner = useCallback((index: number, clientX: number, clientY: number) => {
    const box = cropAreaRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = Math.max(0, Math.min(cropViewSize.width, clientX - box.left));
    const y = Math.max(0, Math.min(cropViewSize.height, clientY - box.top));
    const imgPoint = fromDisplayPoint(x, y);
    setQuad((current) => {
      const base = current ?? defaultQuadForAspect(imageSize.width, imageSize.height, aspect);
      const next = [...base] as Quad;
      next[index] = imgPoint;
      return next;
    });
  }, [aspect, fromDisplayPoint, imageSize.height, imageSize.width, cropViewSize.height, cropViewSize.width]);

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
      const response = await fetch(captured);
      const inputBlob = await response.blob();
      const prepared = await Promise.race([
        prepareImageBlob(inputBlob, srcQuad),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('La imagen tardó demasiado en procesarse. Probá de nuevo.')), 8000)),
      ]);

      // Vuelo hacia el libro 3D best-effort, sin bloquear el cierre.
      const from = cropAreaRef.current?.getBoundingClientRect();
      const target = document.querySelector('[data-book-face-target="' + face + '"]') as HTMLElement | null;
      const toRect = target?.getBoundingClientRect();
      if (from && toRect) {
        setFlyRect({ src: captured, from, to: { x: toRect.left, y: toRect.top, w: toRect.width, h: toRect.height } });
        window.setTimeout(() => setFlyRect(null), 560);
      }

      // Guardar y cerrar de inmediato; si identify-book tarda o falla, no trabar la pantalla.
      const pending = face === 'spine' && onCaptureAndIdentify ? onCaptureAndIdentify(prepared) : onCapture(prepared);
      onClose();
      setBusy(false);
      if (pending && typeof (pending as Promise<unknown>).catch === 'function') {
        void Promise.race([
          Promise.resolve(pending),
          new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('La identificación tardó demasiado; podés reintentar desde el libro.')), 10000)),
        ]).catch((err) => {
          console.warn('[Carpe Diem] escaneo:', err);
          setError(err instanceof Error ? err.message : 'No se pudo identificar el libro.');
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setBusy(false);
    }
  }, [captured, face, onCapture, onCaptureAndIdentify, onClose, quad]);

  const retake = useCallback(() => {
    setCaptured(null);
    setQuad(null);
    setPhase('captura');
    setError(null);
    setAutoLock(false);
    setLockProgress(0);
    stableSinceRef.current = null;
    lastLiveQuadRef.current = null;
    missedReadsRef.current = 0;
    autoCaptureRef.current = false;
    void startCamera();
  }, [startCamera]);

  const activePoint = activeCorner !== null ? displayQuad[activeCorner] : null;
  const zoom = 2.2;
  const previewW = 132;
  const previewH = 132;

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#0f0c0a] text-white"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col px-4 pb-3 pt-2">
        <div className="mb-2 flex items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10" aria-label="Cerrar">
            <X size={22} />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/60">Escanear cara</p>
            <p className="text-base font-semibold">{label}</p>
          </div>
          <button
            type="button"
            onClick={() => { if (torchSupported) { const next=!torch; setTorch(next); const track = stream?.getVideoTracks()[0]; void (track as any)?.applyConstraints?.({ advanced: [{ torch: next }] }).catch(()=>{}); } }}
            className={`flex h-11 w-11 items-center justify-center rounded-full ${torch ? 'bg-amber-300 text-amber-950' : 'bg-white/10 text-white'} ${!torchSupported ? 'opacity-40' : ''}`}
            aria-label="Linterna"
            disabled={!torchSupported}
            title={torchSupported ? 'Linterna' : 'Linterna no disponible'}
          >
            <Flashlight size={20} />
          </button>
        </div>

        {phase === 'captura' && sourceMode === 'camera' && (
          <div className="flex items-center justify-center gap-2 pb-2">
            <button type="button" onClick={() => setCaptureMode('auto')} className={`min-h-[44px] rounded-full px-5 text-sm font-semibold ${captureMode==='auto' ? 'bg-emerald-300 text-emerald-950' : 'bg-white/10 text-white/85'}`}>Auto</button>
            <button type="button" onClick={() => setCaptureMode('manual')} className={`min-h-[44px] rounded-full px-5 text-sm font-semibold ${captureMode==='manual' ? 'bg-white text-stone-900' : 'bg-white/10 text-white/85'}`}>Manual</button>
            {captureMode === 'auto' && (
              <span className={`ml-1 rounded-full px-3 py-1 text-[11px] ${autoLock ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-white/70'}`}>
                {autoLock ? 'No te muevas…' : 'Encuadrá el libro'}
              </span>
            )}
          </div>
        )}

        <div ref={frameRef} className="relative mx-auto flex w-full max-w-[620px] flex-1 items-center justify-center overflow-hidden rounded-[28px] bg-[#14110F]">
          {phase === 'captura' ? (
            <>
              {sourceMode === 'camera' ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => setReady(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center text-white/80">
                  <ImageIcon size={42} />
                  <p className="max-w-xs text-sm">Subí una foto nítida de la cara <strong>{label.toLowerCase()}</strong>.</p>
                  <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-stone-900">
                    <Camera size={18} /> Elegir foto
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)} />
                  </label>
                </div>
              )}

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <svg className="h-full w-full">
                  <defs>
                    <mask id="scan-mask">
                      <rect x="0" y="0" width="100%" height="100%" fill="white" />
                      <polygon points={livePoints ?? guidePoints} fill="black" />
                    </mask>
                  </defs>
                  <rect x="0" y="0" width="100%" height="100%" fill="rgba(0,0,0,0.38)" mask="url(#scan-mask)" />
                  {livePoints && captureMode === 'auto' && (
                    <polygon points={livePoints} fill={autoLock ? 'rgba(74,222,128,0.10)' : 'rgba(255,216,77,0.06)'} stroke={autoLock ? '#86EFAC' : '#FFD84D'} strokeWidth={autoLock ? '3' : '2'} strokeDasharray={autoLock ? '0' : '10 8'} />
                  )}
                  {!livePoints && (
                    <polygon points={guidePoints} fill="rgba(255,216,77,0.05)" stroke="#FFD84D" strokeWidth="2.5" strokeDasharray="8 8" />
                  )}
                </svg>
              </div>

              <div className="pointer-events-none absolute bottom-3 left-0 right-0 px-4 text-center">
                {sourceMode === 'camera' ? (
                  captureMode === 'auto' ? (
                    <>
                      <p className="text-sm font-medium text-white/90">{autoLock ? 'No te muevas…' : 'Encuadrá el libro'}</p>
                      <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-white/20">
                        <div className="h-full rounded-full bg-emerald-300 transition-[width] duration-150 motion-reduce:transition-none" style={{ width: Math.round(lockProgress * 100) + '%' }} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-white/85">Alineá la cara dentro del marco</p>
                  )
                ) : (
                  <p className="text-sm text-white/85">Después vas a poder ajustar las esquinas</p>
                )}
              </div>
            </>
          ) : (
            <div className="relative flex h-full w-full items-center justify-center p-4">
              {captured && (
                <div ref={cropAreaRef} className="relative overflow-hidden rounded-xl shadow-2xl" style={{ width: cropViewSize.width, height: cropViewSize.height, touchAction: 'none' }}>
                  <img src={captured} alt="Captura" className="absolute inset-0 h-full w-full select-none object-contain" draggable={false} />
                  <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                    <defs>
                      <mask id="crop-mask">
                        <rect x="0" y="0" width="100%" height="100%" fill="white" />
                        <polygon points={polygonPoints} fill="black" />
                      </mask>
                    </defs>
                    <rect x="0" y="0" width="100%" height="100%" fill="rgba(0,0,0,0.42)" mask="url(#crop-mask)" />
                    <polygon points={polygonPoints} fill="rgba(255,216,77,0.05)" stroke="#FFD84D" strokeWidth="2.5" />
                    {displayQuad.map((p, i) => {
                      const next = displayQuad[(i + 1) % 4];
                      return <line key={i} x1={p.x} y1={p.y} x2={next.x} y2={next.y} stroke={CORNER_COLORS[i]} strokeWidth="2.5" />;
                    })}
                  </svg>
                  {displayQuad.map((p, index) => (
                    <button
                      key={index}
                      type="button"
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: p.x, top: p.y, width: 44, height: 44 }}
                      onPointerDown={onPointerDownCorner(index)}
                      onPointerMove={onPointerMoveCorner(index)}
                      onPointerUp={onPointerUpCorner}
                      onPointerCancel={onPointerUpCorner}
                      aria-label={`Esquina ${index + 1}`}
                    >
                      <span className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#FFD84D] bg-[#FFD84D]/20 shadow-[0_0_0_2px_rgba(0,0,0,0.35)]" />
                      <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFD84D]" />
                    </button>
                  ))}

                  {activePoint && captured && (
                    <div className="pointer-events-none absolute z-20 overflow-hidden rounded-full border-2 border-white shadow-2xl" style={{ width: previewW, height: previewH, left: activePoint.x - previewW / 2, top: Math.max(-previewH - 16, activePoint.y - previewH - 28), backgroundColor: '#111' }}>
                      <div className="absolute inset-0" style={{ backgroundImage: `url(${captured})`, backgroundRepeat: 'no-repeat', backgroundSize: `${cropViewSize.width * zoom}px ${cropViewSize.height * zoom}px`, backgroundPosition: `${-activePoint.x * zoom + previewW / 2}px ${-activePoint.y * zoom + previewH / 2}px` }} />
                      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/80" />
                      <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/80" />
                      <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40 bg-[#FFD84D]" />
                    </div>
                  )}
                </div>
              )}
              <p className="pointer-events-none absolute bottom-3 left-0 right-0 px-6 text-center text-sm text-white/85">
                Arrastrá las esquinas amarillas. La lupa te ayuda a apuntar fino.
              </p>
            </div>
          )}
        </div>

        {error && <p className="mx-auto mt-2 max-w-[620px] rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}

        <div className="mx-auto mt-3 flex w-full max-w-[620px] shrink-0 items-center justify-center gap-3">
          {phase === 'captura' ? (
            <>
              <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium text-white">
                <ImageIcon size={18} /> Galería
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)} />
              </label>
              <button type="button" onClick={onShoot} disabled={sourceMode !== 'camera' || !ready} className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white/35 bg-white text-stone-900 disabled:opacity-40" aria-label="Capturar">
                <Camera size={28} />
              </button>
              <div className="min-w-[96px] text-center text-xs text-white/60">{ready ? (captureMode === 'auto' ? 'Auto activo' : 'Listo') : sourceMode === 'camera' ? 'Iniciando…' : 'Modo foto'}</div>
            </>
          ) : (
            <>
              <button type="button" onClick={retake} className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium text-white">
                <RefreshCw size={18} /> Reintentar
              </button>
              <button type="button" onClick={() => void handleConfirm()} disabled={busy || !quad} className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#7FB59A] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                <Check size={18} /> {busy ? 'Procesando…' : 'Confirmar'}
              </button>
            </>
          )}
        </div>
      </div>

      {flyRect && (
        <div className="pointer-events-none fixed inset-0 z-[120]">
          <img
            src={flyRect.src}
            alt=""
            className="absolute rounded-md shadow-2xl"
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
                el.style.transform = `translate(${dx}px,${dy}px) scale(${Math.min(sx, sy)})`;
                el.style.opacity = '0.35';
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
