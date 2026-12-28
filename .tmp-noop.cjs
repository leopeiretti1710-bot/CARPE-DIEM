const fs=require('fs');
let s=fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');
// hook up controls ref to camera rig via global event not worth; simpler: keep CameraRig as-is but also disable on drag using state inside it.
s = fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');
fs.writeFileSync('src/components/scene/RoomCanvas.tsx',s); console.log('noop');
