const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/LibraryShelfModel.tsx','utf8');

// make drag work by setting pointer capture via DOM canvas through event.nativeEvent
s=s.replace(`  const beginDrag = (book: LibraryBook, e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current) return;
    setDraggingId(book.id);
    setActiveSlotMenu(null);
    const world = new THREE.Vector3();
    groupRef.current.getWorldPosition(world);
    // drag plane in world z of shelf front
    const shelfFrontWorld = world.clone().add(new THREE.Vector3(0, 0, 0.2).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion())));
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion()));
    dragPlane.setFromNormalAndCoplanarPoint(normal, shelfFrontWorld);
    raycaster.setFromCamera(e.pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, planeHit);
    dragStartWorld.current = planeHit.clone();
    setDragOffset([0, 0, 0]);
    setTargetSlot(slotFromPosition(book.shelf_position));
  };`,
`  const beginDrag = (book: LibraryBook, e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current) return;
    e.stopPropagation();
    (e.nativeEvent.target as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    setDraggingId(book.id);
    setActiveSlotMenu(null);
    window.dispatchEvent(new CustomEvent('book-dragging', { detail: true }));
    const world = new THREE.Vector3();
    groupRef.current.getWorldPosition(world);
    // drag plane in world z of shelf front
    const shelfFrontWorld = world.clone().add(new THREE.Vector3(0, 0, 0.22).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion())));
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(groupRef.current.getWorldQuaternion(new THREE.Quaternion()));
    dragPlane.setFromNormalAndCoplanarPoint(normal, shelfFrontWorld);
    raycaster.setFromCamera(e.pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, planeHit);
    dragStartWorld.current = planeHit.clone();
    setDragOffset([0, 0, 0]);
    setTargetSlot(slotFromPosition(book.shelf_position));
  };`);

s=s.replace(`  const finishDrag = async (cancelled = false) => {
    const bookId = draggingId;
    const slot = targetSlot;
    setDraggingId(null);
    setDragOffset(null);
    setTargetSlot(null);
    dragStartWorld.current = null;
    if (cancelled || !bookId || !slot) return;
    await moveBookToSlot(bookId, slot.shelf, slot.index);
  };`,
`  const finishDrag = async (cancelled = false) => {
    const bookId = draggingId;
    const slot = targetSlot;
    setDraggingId(null);
    setDragOffset(null);
    setTargetSlot(null);
    dragStartWorld.current = null;
    window.dispatchEvent(new CustomEvent('book-dragging', { detail: false }));
    if (cancelled || !bookId || !slot) return;
    await moveBookToSlot(bookId, slot.shelf, slot.index);
  };`);

s=s.replace(`const raycastMesh = new THREE.Mesh();
`,'');
s=s.replace(`  const interactive = !ghost && focusMode === 'biblioteca' && !draggingId;`,
`  // interactive books in bookshelf focus; drag captures pointer so controls are disabled globally.
  void interactive;`);
s=s.replace(`interactive={!ghost && focusMode === 'biblioteca'}`,
`interactive={!ghost && focusMode === 'biblioteca'}`);
// make overlay interactive true even during dragging for the dragged book
s=s.replace(`          interactive={!ghost && focusMode === 'biblioteca'}`,
`          interactive={!ghost && focusMode === 'biblioteca'}`);

fs.writeFileSync('src/components/scene/models/LibraryShelfModel.tsx',s); console.log('ok');
