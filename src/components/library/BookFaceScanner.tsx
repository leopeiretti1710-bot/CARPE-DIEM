import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Flashlight, RefreshCw, X } from 'lucide-react';
import { FACE_ASPECTS, FACE_LABELS, type BookFace } from '../../data/library';
import { defaultQuadForAspect, quadToAspectRatio, warpPerspective, type Quad } from '../../lib/perspective';

type Props = {
  face: BookFace;
  onClose: () => void;
  onCapture: (blob: Blob) => Promise<void> | void;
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
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo abrir la imagen elegida.'));
      img.src = url;
    });
    const naturalRatio = quadToAspectRatio(quad);
    const targetRatio = naturalRatio > 0 ? naturalRatio : ratio;
    const longSide = 1024;
    const outW = Math.round(targetRatio >= 1 ? longSide : longSide * targetRatio);
    const outH = Math.round(targetRatio >= 1 ? longSide / targetRatio : longSide);
    const warped = warpPerspective(image, quad, outW, outH);
    return await canvasToBlob(warped);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function BookFaceScanner({ face, onClose, onCapture }: Props) {
  const [phase, setPhase] = useState<Phase>('captura');
  const [manualMode, setManualMode] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [lens, setLens] = useState<{ x: number; y: number; corner: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const ratio = FACE_ASPECTS[face];

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador no permite usar la cámara. Probá con «Elegir de galería».');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      const supportsTorch = stream.getVideoTracks().some((track) => {
        const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
        return typeof caps.torch === 'boolean';
      });
      setTorchSupported(supportsTorch);
      setTorchOn(false);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setError('No se pudo abrir la cámara. Revisá los permisos o usá la galería.');
    }
  }, [stopCamera]);

  useEffect(() => {
    if (phase === 'captura' && manualMode) void startCamera();
    else stopCamera();
  }, [phase, manualMode, startCamera, stopCamera]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      } as MediaTrackConstraints);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
      setError('La linterna no está disponible en este dispositivo.');
    }
  }, [torchOn]);

  const acceptFile = useCallback((file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Elegí una imagen válida.');
      return;
    }
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    const url = URL.createObjectURL(file);
    photoUrlRef.current = url;
    setPhotoBlob(file);
    setPhotoUrl(url);
    setError(null);
    setPhase('ajuste');
  }, []);

  const handleShot = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setError('La cámara todavía no está lista. Probá de nuevo.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError('No se pudo capturar la foto.');
          return;
        }
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
        const url = URL.createObjectURL(blob);
        photoUrlRef.current = url;
        setPhotoBlob(blob);
        setPhotoUrl(url);
        setPhase('ajuste');
      },
      'image/jpeg',
      0.95,
    );
  }, []);

  useEffect(() => {
    const img = imageRef.current;
    if (phase !== 'ajuste' || !img || !photoUrl) return;
    const init = () => {
      setQuad(defaultQuadForAspect(img.naturalWidth, img.naturalHeight, ratio));
    };
    if (img.complete && img.naturalWidth > 0) init();
    else img.onload = init;
  }, [phase, photoUrl, ratio]);

  const cornerToClient = useCallback((index: number): { x: number; y: number } | null => {
    const img = imageRef.current;
    if (!img || !quad) return null;
    const rect = img.getBoundingClientRect();
    return {
      x: rect.left + quad[index].x * (rect.width / img.naturalWidth),
      y: rect.top + quad[index].y * (rect.height / img.naturalHeight),
    };
  }, [quad]);

  const handlePointer = useCallback(
    (event: React.PointerEvent<HTMLDivElement>, index: number) => {
      const img = imageRef.current;
      if (!img || !quad) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === 'pointerdown') {
        (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
        setDragging(index);
      } else if (event.type === 'pointerup' || event.type === 'pointercancel') {
        setDragging(null);
        setLens(null);
        return;
      }
      if (dragging !== index && event.type !== 'pointerdown') return;
      const rect = img.getBoundingClientRect();
      const imageX = ((event.clientX - rect.left) / rect.width) * img.naturalWidth;
      const imageY = ((event.clientY - rect.top) / rect.height) * img.naturalHeight;
      const next = [...quad] as Quad;
      next[index] = {
        x: Math.max(0, Math.min(img.naturalWidth, imageX)),
        y: Math.max(0, Math.min(img.naturalHeight, imageY)),
      };
      setQuad(next);
      setLens({ x: event.clientX, y: event.clientY, corner: index });
    },
    [quad, dragging],
  );

  const handleConfirm = useCallback(async () => {
    if (!photoBlob || !quad) return;
    setProcessing(true);
    setError(null);
    try {
      const blob = await prepareImageBlob(photoBlob, quad, ratio);
      await onCapture(blob);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la imagen.');
    } finally {
      setProcessing(false);
    }
  }, [photoBlob, quad, ratio, onCapture, onClose]);

  const guideStyle = useMemo(() => ({ aspectRatio: String(ratio) }), [ratio]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center">
      <div className="sheet-safe flex h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#161821] text-white shadow-2xl sm:h-auto sm:max-h-[92dvh] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-[#FFD84D]">Escanear cara</p>
            <h2 className="text-lg font-semibold">{FACE_LABELS[face]}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10"
            aria-label="Cerrar escáner"
          >
            <X size={20} />
          </button>
        </div>

        {error && <p className="mx-4 mt-3 rounded-xl bg-[#4A2230] px-3 py-2 text-sm text-[#FFD7DC]">{error}</p>}

        {phase === 'captura' ? (
          <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-4">
            {manualMode ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none relative z-10 flex h-[62%] w-full items-center justify-center">
                  <div
                    style={guideStyle}
                    className="h-full max-h-[520px] rounded-xl border-2 border-dashed border-[#FFD84D]/90 bg-black/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                  />
                </div>
                {torchSupported && (
                  <button
                    type="button"
                    onClick={() => void toggleTorch()}
                    className={`absolute right-4 top-4 z-20 flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-sm font-semibold ${
                      torchOn ? 'bg-[#FFD84D] text-[#2A2200]' : 'bg-black/60 text-white'
                    }`}
                  >
                    <Flashlight size={18} /> Linterna
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShot}
                  className="absolute bottom-6 z-20 flex min-h-[56px] items-center gap-2 rounded-full bg-[#FFD84D] px-8 text-base font-bold text-[#2A2200] shadow-lg"
                >
                  <Camera size={22} /> Capturar
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-4 text-center">
                <Camera size={48} className="text-[#FFD84D]" />
                <p className="max-w-xs text-sm text-white/80">
                  Usá la cámara del dispositivo para tomar la foto de la cara <b>{FACE_LABELS[face]}</b>.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[52px] items-center gap-2 rounded-2xl bg-[#FFD84D] px-6 font-bold text-[#2A2200]"
                >
                  <Camera size={20} /> Tomar foto
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => acceptFile(e.target.files?.[0])}
                />
              </div>
            )}

            <div className="absolute bottom-24 left-0 right-0 z-20 flex items-center justify-center gap-2 px-4">
              <button
                type="button"
                onClick={() => setManualMode((v) => !v)}
                className="min-h-[44px] rounded-2xl bg-white/15 px-4 text-sm font-medium"
              >
                {manualMode ? 'Modo Foto' : 'Modo Manual'}
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-medium"
              >
                <ImageIcon size={17} /> Elegir de galería
              </button>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1 overflow-auto bg-[#0D0F16] p-3">
              {photoUrl && (
                <div className="relative mx-auto w-fit">
                  <img
                    ref={imageRef}
                    src={photoUrl}
                    alt={`Foto de ${FACE_LABELS[face]} para ajustar`}
                    className="block max-h-[58dvh] w-full max-w-full select-none object-contain"
                    draggable={false}
                  />
                  {quad && (
                    <svg className="pointer-events-none absolute inset-0 h-full w-full">
                      <polygon
                        points={quad
                          .map((point) => {
                            const img = imageRef.current;
                            if (!img) return '0,0';
                            const rect = { w: img.clientWidth, h: img.clientHeight };
                            return `${(point.x / img.naturalWidth) * rect.w},${(point.y / img.naturalHeight) * rect.h}`;
                          })
                          .join(' ')}
                        fill="rgba(255,216,77,0.12)"
                        stroke="#FFD84D"
                        strokeWidth="2"
                      />
                    </svg>
                  )}
                  {quad &&
                    quad.map((_, index) => {
                      const pos = cornerToClient(index);
                      const img = imageRef.current;
                      const parent = img?.parentElement?.getBoundingClientRect();
                      if (!pos || !parent) return null;
                      return (
                        <div
                          key={index}
                          onPointerDown={(e) => handlePointer(e, index)}
                          onPointerMove={(e) => handlePointer(e, index)}
                          onPointerUp={(e) => handlePointer(e, index)}
                          onPointerCancel={(e) => handlePointer(e, index)}
                          className="absolute z-20 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/80 shadow-lg"
                          style={{
                            left: pos.x - parent.left,
                            top: pos.y - parent.top,
                            background: CORNER_COLORS[index],
                            touchAction: 'none',
                          }}
                          aria-label={`Esquina ${index + 1}`}
                        />
                      );
                    })}
                </div>
              )}
              <p className="mt-3 text-center text-xs text-white/60">
                Arrastrá las 4 esquinas amarillas. La lupa te ayuda a encuadrar.
              </p>
            </div>

            <div className="flex items-center gap-2 border-t border-white/10 p-4 pb-safe">
              <button
                type="button"
                onClick={() => {
                  const img = imageRef.current;
                  if (img) setQuad(defaultQuadForAspect(img.naturalWidth, img.naturalHeight, ratio));
                }}
                className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/10 px-4 text-sm"
              >
                <RefreshCw size={17} /> Centerar
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('captura');
                  setQuad(null);
                }}
                className="min-h-[48px] rounded-2xl bg-white/10 px-4 text-sm"
              >
                Repetir
              </button>
              <button
                type="button"
                disabled={!quad || processing}
                onClick={() => void handleConfirm()}
                className="ml-auto flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FFD84D] font-bold text-[#2A2200] disabled:opacity-50"
              >
                <Check size={19} /> {processing ? 'Procesando…' : 'Confirmar'}
              </button>
            </div>
          </div>
        )}

        {lens && photoUrl && (
          <Magnifier photoUrl={photoUrl} x={lens.x} y={lens.y} corner={lens.corner} />
        )}
      </div>
    </div>
  );
}

function Magnifier({ photoUrl, x, y, corner }: { photoUrl: string; x: number; y: number; corner: number }) {
  const style = useMemo(
    () => ({
      left: Math.max(8, x - 62),
      top: Math.max(8, y - 150),
      backgroundImage: `url(${photoUrl})`,
      backgroundPosition: `${50 - (x / window.innerWidth) * 100}% ${50 - (y / window.innerHeight) * 100}%`,
    }),
    [photoUrl, x, y],
  );
  return (
    <div
      className="pointer-events-none fixed z-[60] flex h-28 w-28 items-center justify-center rounded-full border-4 border-[#FFD84D] bg-white/10 bg-no-repeat shadow-2xl"
      style={{ ...style, backgroundSize: '320% auto' }}
    >
      <span className="text-3xl font-light leading-none text-white drop-shadow">+</span>
      <span className="absolute -bottom-7 rounded-full bg-black/70 px-2 text-[10px] text-white">
        Esquina {corner + 1}
      </span>
    </div>
  );
}
