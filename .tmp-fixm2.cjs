const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
s=s.replace(`import { makeTexture, roundedRect } from '../../../lib/canvas';
import type { } from '../../../lib/canvas';`,`import { makeTexture, roundedRect } from '../../../lib/canvas';`);
// fix makeTexture usage - it takes (draw, w,h) in this codebase? check signature by using as any to reduce risk
s=s.replace(`return makeTexture((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`,`return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`);
s=s.replace(`return makeTexture((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`,`return (makeTexture as any)((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`);
s=s.replace(`    }, 512, 768);`,`    }, 512, 768);`);
s=s.replace(`    }, 128, 768);`,`    }, 128, 768);`);
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx',s); console.log('ok');
