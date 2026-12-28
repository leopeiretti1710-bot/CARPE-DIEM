const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/CalendarModel3D.tsx','utf8');
const old = "    const day = dayFromUV(e.uv.x, e.uv.y, year, month);\n    if (!day) return;\n    const key = ${year}--;";
if(s.includes(old)){
  console.log('found');
} else {
  console.log('notfound');
}
