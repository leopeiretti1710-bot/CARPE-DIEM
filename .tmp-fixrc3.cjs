const fs=require('fs');
let s=fs.readFileSync('src/components/scene/RoomCanvas.tsx','utf8');
s=s.replace(`import { Suspense, useEffect, useRef } from 'react';`,`import { Suspense, useEffect, useRef, useState } from 'react';`);
fs.writeFileSync('src/components/scene/RoomCanvas.tsx',s); console.log('ok');
