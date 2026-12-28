const fs=require('fs');
let s=fs.readFileSync('src/components/library/BookFaceScanner.tsx','utf8');

const old = `  const stopCamera = useCallback(() => {
    setStream((current) => {
      current?.getTracks().forEach((track) => track.stop());
      return null;
    });
    setTorch(false);
    setTorchSupported(false);
    setReady(false);
  }, []);`;
const neu = `  const stopCamera = useCallback(() => {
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
  }, []);`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

const old2 = `  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSourceMode('file');
      setError('Este dispositivo no permite abrir la cǭmara acǭ. PodǸs subir una foto desde tu galer��a.');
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
      setError('No pudimos abrir la cǭmara. Revisǭ permisos o sub�� una foto.');
    }
  }, []);`;
const neu2 = `  const startCamera = useCallback(async () => {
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
  }, []);`;
if(s.includes(old2)) s=s.replace(old2,neu2);

fs.writeFileSync('src/components/library/BookFaceScanner.tsx',s); console.log('ok');
