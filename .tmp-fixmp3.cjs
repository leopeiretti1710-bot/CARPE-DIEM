const fs=require('fs');
let s=fs.readFileSync('src/components/hud/Mp3ClickWheel.tsx','utf8');
s=s.replace(
`  const onRingPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();`,
`  const onRingPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();`);
s=s.replace(
`  const onRingPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();`,
`  const onRingPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();`);
s=s.replace(
`  const onRingPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    // tap on ring (not dragged): left side = prev, right side = next
    if (!d.moved) {
      const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();`,
`  const onRingPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    // tap on ring (not dragged): left side = prev, right side = next
    if (!d.moved) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();`);
s=s.replace(`(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);`,`(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);`);
fs.writeFileSync('src/components/hud/Mp3ClickWheel.tsx',s); console.log('ok');
