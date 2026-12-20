const fs=require('fs');
let s=fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');

// restore CameraRig with drag-disable
const old = `function CameraRig() {
  const { camera, size } = useThree();
  const controls = useRef<any>(null);
  const focusMode = useRoomStore((s) => s.focusMode);
  const items = useRoomStore((s) => s.items);

  const defaultTarget = new THREE.Vector3(-0.15, 1.0, -0.15);
  const defaultPos = new THREE.Vector3(8.6, 6.5, 8.6);

  useFrame((_, delta) => {
    let desiredTarget = defaultTarget;
    let desiredPos = defaultPos;
    const aspect = size.width / Math.max(1, size.height);

    if (focusMode === 'biblioteca' || focusMode === 'libro') {
      const lib = items.find((i) => i.type === 'biblioteca');
      if (lib) {
        const p = getPlacementWorldPosition(lib, CATALOG_BY_ID.biblioteca);
        // encuadre completo: cornisa + patas + ancho total
        const target = new THREE.Vector3(p[0], 1.0, p[2] + 0.2);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const h = 2.05;
        const w = 2.25;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * 1.18;
        desiredTarget = target;
        desiredPos = new THREE.Vector3(p[0], 1.05, p[2] + dist);
      }
    } else if (focusMode === 'calendario') {
      const cal = items.find((i) => i.type === 'calendario');
      if (cal) {
        const p = getPlacementWorldPosition(cal, CATALOG_BY_ID.calendario);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const dayView = useRoomStore.getState().calendarView === 'day';
        // Más aire para que no se corte el espiral/cordón superior ni el borde inferior.
        const h = dayView ? 1.75 : 2.35;
        const w = dayView ? 1.35 : 1.75;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * (dayView ? 1.05 : 1.28);
        const yTarget = dayView ? 1.05 : 1.08;
        const yPos = dayView ? 1.08 : 1.16;
        if (cal.rotation === 270 || cal.rotation === 90) {
          desiredTarget = new THREE.Vector3(p[0] + 0.05, p[1] + yTarget, p[2]);
          desiredPos = new THREE.Vector3(p[0] + dist, p[1] + yPos, p[2]);
        } else {
          desiredTarget = new THREE.Vector3(p[0], p[1] + yTarget, p[2] + 0.05);
          desiredPos = new THREE.Vector3(p[0], p[1] + yPos, p[2] + dist);
        }
      }
    }

    const k = 1 - Math.exp(-delta * 3.5);
    camera.position.lerp(desiredPos, k);
    if (controls.current?.target) {
      controls.current.target.lerp(desiredTarget, k);
      controls.current.update();
    } else {
      camera.lookAt(desiredTarget);
    }
  });

  return null;
}`;
const neu = `function CameraRig() {
  const { camera, size } = useThree();
  const controls = useRef<any>(null);
  const focusMode = useRoomStore((s) => s.focusMode);
  const items = useRoomStore((s) => s.items);
  const [bookDragging, setBookDragging] = useState(false);

  useEffect(() => {
    const on = (e: Event) => setBookDragging(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('book-dragging', on as EventListener);
    return () => window.removeEventListener('book-dragging', on as EventListener);
  }, []);

  const defaultTarget = new THREE.Vector3(-0.15, 1.0, -0.15);
  const defaultPos = new THREE.Vector3(8.6, 6.5, 8.6);

  useFrame((_, delta) => {
    let desiredTarget = defaultTarget;
    let desiredPos = defaultPos;
    const aspect = size.width / Math.max(1, size.height);

    if (focusMode === 'biblioteca' || focusMode === 'libro') {
      const lib = items.find((i) => i.type === 'biblioteca');
      if (lib) {
        const p = getPlacementWorldPosition(lib, CATALOG_BY_ID.biblioteca);
        // encuadre completo: cornisa + patas + ancho total
        const target = new THREE.Vector3(p[0], 1.0, p[2] + 0.2);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const h = 2.05;
        const w = 2.25;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * 1.18;
        desiredTarget = target;
        desiredPos = new THREE.Vector3(p[0], 1.05, p[2] + dist);
      }
    } else if (focusMode === 'calendario') {
      const cal = items.find((i) => i.type === 'calendario');
      if (cal) {
        const p = getPlacementWorldPosition(cal, CATALOG_BY_ID.calendario);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const dayView = useRoomStore.getState().calendarView === 'day';
        // Más aire para que no se corte el espiral/cordón superior ni el borde inferior.
        const h = dayView ? 1.75 : 2.35;
        const w = dayView ? 1.35 : 1.75;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * (dayView ? 1.05 : 1.28);
        const yTarget = dayView ? 1.05 : 1.08;
        const yPos = dayView ? 1.08 : 1.16;
        if (cal.rotation === 270 || cal.rotation === 90) {
          desiredTarget = new THREE.Vector3(p[0] + 0.05, p[1] + yTarget, p[2]);
          desiredPos = new THREE.Vector3(p[0] + dist, p[1] + yPos, p[2]);
        } else {
          desiredTarget = new THREE.Vector3(p[0], p[1] + yTarget, p[2] + 0.05);
          desiredPos = new THREE.Vector3(p[0], p[1] + yPos, p[2] + dist);
        }
      }
    }

    const k = 1 - Math.exp(-delta * 3.5);
    camera.position.lerp(desiredPos, k);
    if (controls.current?.target) {
      controls.current.target.lerp(desiredTarget, k);
      controls.current.update();
    } else {
      camera.lookAt(desiredTarget);
    }
  });

  return (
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
      enabled={focusMode === 'none' && !bookDragging}
    />
  );
}`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old, neu);
s=s.replace(`function Controls() {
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

`, '');
s=s.replace(`      <CameraRig />
      <Controls />`, `      <CameraRig />`);
fs.writeFileSync('src/components/scene/RoomCanvas.tsx',s); console.log('ok');
