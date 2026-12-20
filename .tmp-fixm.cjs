const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
s=s.replace(`import { makeTexture, roundedRect } from '../../../lib/canvas';`,`import { makeTexture, roundedRect } from '../../../lib/canvas';
import type { } from '../../../lib/canvas';`);
s=s.replace(`const SHELF_DEPTH = 0.38;
`,'');
s=s.replace(`  const fallbackCover = useMemo(() => {
    return makeTexture((ctx, canvas) => {`,
`  const fallbackCover = useMemo(() => {
    return makeTexture((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`);
s=s.replace(`  const fallbackSpine = useMemo(() => {
    return makeTexture((ctx, canvas) => {`,
`  const fallbackSpine = useMemo(() => {
    return makeTexture((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {`);
s=s.replace(`      setTextures((prev) => {
        Object.values(prev).forEach((t) => t?.dispose());`, `      setTextures((prev) => {
        Object.values(prev).forEach((t) => t?.dispose());`);
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx',s); console.log('ok');
