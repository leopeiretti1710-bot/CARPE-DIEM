const fs=require('fs');
let s=fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');
const old = `export function RoomCanvas({ onOpenLibrary, onOpenCalendar }: Props) {`;
if(!s.includes(old)) throw new Error('nf');
const neu = `function Controls() {
  const focusMode = useRoomStore((s) => s.focusMode);
  const [bookDragging, setBookDragging] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setBookDragging(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('book-dragging', on as EventListener);
    return () => window.removeEventListener('book-dragging', on as EventListener);
  }, []);
  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      target={[-0.15, 1.0, -0.15]}
      minDistance={4}
      maxDistance={15}
      minPolarAngle={0.45}
      maxPolarAngle={1.35}
      minAzimuthAngle={0.1}
      maxAzimuthAngle={1.45}
      enablePan={false}
      enabled={focusMode === 'none' && !bookDragging}
    />
  );
}

export function RoomCanvas({ onOpenLibrary, onOpenCalendar }: Props) {`;
s=s.replace(old, neu);

// remove old OrbitControls inside CameraRig? easier keep CameraRig for camera lerp only and mount Controls separately.
s=s.replace(`  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      target={[-0.15, 1.0, -0.15]}
      minDistance={4}
      maxDistance={15}
      minPolarAngle={0.45}
      maxPolarAngle={1.35}
      minAzimuthAngle={0.1}
      maxAzimuthAngle={1.45}
      enablePan={false}
      enabled={focusMode === 'none'}
    />
  );`, `  return null;`);

s=s.replace(`      <CameraRig />
    </Canvas>`, `      <CameraRig />
      <Controls />
    </Canvas>`);
fs.writeFileSync('src/components/scene/RoomCanvas.tsx',s); console.log('ok');
