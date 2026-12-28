const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
s = s.replace(/const fallbackCover = useMemo\(\(\) => \{[\s\S]*?\n  \}, \[\]\);\n\n  const fallbackSpine = useMemo\(\(\) => \{[\s\S]*?\n  \}, \[\]\);/, `const fallbackCover = useMemo(() => {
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
  }, []);`);
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx', s);
console.log('ok');
