const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
const old = `  const fallbackCover = useMemo(() => {
    return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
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
    return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, palette.dark); grad.addColorStop(1, palette.main);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = palette.accent; ctx.fillRect(18, 42, canvas.width - 36, 14); ctx.fillRect(18, canvas.height - 56, canvas.width - 36, 14);
      ctx.save(); ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = palette.text; ctx.font = 'bold 38px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((book.title || 'Libro').slice(0, 26), 0, 0);
      ctx.restore();
    }, 128, 768);
  }, [book.title, palette]);`;
const neu = `  const fallbackCover = useMemo(() => {
    return makeTexture(512, 768, (ctx) => {
      roundedRect(ctx, 0, 0, 512, 768, 40);
      const grad = ctx.createLinearGradient(0, 0, 0, 768);
      grad.addColorStop(0, palette.main);
      grad.addColorStop(1, palette.dark);
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 6;
      ctx.strokeRect(54, 54, 512 - 108, 768 - 108);
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 56px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const words = (book.title || 'Libro').split(/\\s+/); const lines: string[] = []; let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > 512 - 130 && line) { lines.push(line); line = word; } else line = test;
      }
      if (line) lines.push(line);
      lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 64, 110 + i * 72));
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.font = '28px Georgia, serif';
      ctx.fillText((book.author || 'Autor').slice(0, 28), 64, 768 - 120);
    });
  }, [book.author, book.title, palette]);

  const fallbackSpine = useMemo(() => {
    return makeTexture(128, 768, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 768);
      grad.addColorStop(0, palette.dark); grad.addColorStop(1, palette.main);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 768);
      ctx.fillStyle = palette.accent; ctx.fillRect(18, 42, 128 - 36, 14); ctx.fillRect(18, 768 - 56, 128 - 36, 14);
      ctx.save(); ctx.translate(128 / 2, 768 / 2); ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = palette.text; ctx.font = 'bold 38px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((book.title || 'Libro').slice(0, 26), 0, 0);
      ctx.restore();
    });
  }, [book.title, palette]);`;
if(!s.includes(old)) throw new Error('not found');
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx', s.replace(old, neu));
console.log('ok');
