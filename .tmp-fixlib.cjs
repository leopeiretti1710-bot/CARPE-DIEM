const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');
s=s.replace(`  // interactive books in bookshelf focus; drag captures pointer so controls are disabled globally.
  void interactive;`,'');
s=s.replace(`  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (!draggingId || !dragStartWorld.current || !groupRef.current) return;
      const rect = (ev.target as HTMLElement | null)?.ownerDocument?.defaultView ? undefined : undefined;
      // use NDC from window event via three raycaster requires pointer; fallback compute from DOM canvas not available here.
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [draggingId]);`,'');
fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx',s); console.log('ok');
