const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
const old = `  const fallbackCover = useMemo(() => {
    return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = FALLBACK.cover;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(40, 60, canvas.width - 80, 10);
      ctx.fillRect(40, canvas.height - 90, canvas.width - 80, 10);
    }, 512, 768);
  }, []);

  const fallbackSpine = useMemo(() => {
    return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = FALLBACK.spine;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(18, 40, canvas.width - 36, 8);
      ctx.fillRect(18, canvas.height - 60, canvas.width - 36, 8);
    }, 128, 768);
  }, []);`;
const neu = `  const fallbackCover = useMemo(() => {
    return makeTexture(512, 768, (ctx) => {
      ctx.clearRect(0, 0, 512, 768);
      ctx.fillStyle = FALLBACK.cover;
      ctx.fillRect(0, 0, 512, 768);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(40, 60, 512 - 80, 10);
      ctx.fillRect(40, 768 - 90, 512 - 80, 10);
    });
  }, []);

  const fallbackSpine = useMemo(() => {
    return makeTexture(128, 768, (ctx) => {
      ctx.clearRect(0, 0, 128, 768);
      ctx.fillStyle = FALLBACK.spine;
      ctx.fillRect(0, 0, 128, 768);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(18, 40, 128 - 36, 8);
      ctx.fillRect(18, 768 - 60, 128 - 36, 8);
    });
  }, []);`;
if(!s.includes(old)) throw new Error('not found');
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx', s.replace(old, neu));
console.log('ok');
