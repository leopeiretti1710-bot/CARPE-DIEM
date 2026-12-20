const fs=require('fs');
let s=fs.readFileSync('src/components/scene/models/CalendarModel3D.tsx','utf8');
const old=`import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useLibraryStore } from '../../../store/useLibraryStore';
import { useRoomStore } from '../../../store/useRoomStore';
import { dayFromUV, makeCalendarTexture, parseMonthKey } from '../../../lib/calendarTexture';
import type { ThreeEvent } from '@react-three/fiber';

type Props = { ghost?: boolean; valid?: boolean; year?: number; month?: number };

const noRaycast = () => null;`;
if(!s.includes(old)) {
  // try actual
}
console.log(s.slice(0,200));
