const fs=require('fs');
let s=fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');
const old=`    } else if (focusMode === 'calendario') {
      const cal = items.find((i) => i.type === 'calendario');
      if (cal) {
        const p = getPlacementWorldPosition(cal, CATALOG_BY_ID.calendario);
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
        const h = 2.05; // incluye clavo/espiral y borde inferior
        const w = 1.7;
        const distH = (h / 2) / Math.tan(fov / 2);
        const distW = (w / 2) / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distH, distW) * 1.2;
        if (cal.rotation === 270 || cal.rotation === 90) {
          desiredTarget = new THREE.Vector3(p[0] + 0.05, p[1] + 0.2, p[2]);
          desiredPos = new THREE.Vector3(p[0] + dist, p[1] + 0.25, p[2]);
        } else {
          desiredTarget = new THREE.Vector3(p[0], p[1] + 0.2, p[2] + 0.05);
          desiredPos = new THREE.Vector3(p[0], p[1] + 0.25, p[2] + dist);
        }
      }
    }`;
const neu=`    } else if (focusMode === 'calendario') {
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
    }`;
if(!s.includes(old)) throw new Error('nf');
fs.writeFileSync('src/components/scene/RoomCanvas.tsx', s.replace(old,neu));
console.log('ok');
