const fs=require('fs');
let s=fs.readFileSync('src/components/library/BookFaceScanner.tsx','utf8');

s=s.replace(
`import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Flashlight, RefreshCw, X } from 'lucide-react';
import { FACE_ASPECTS, FACE_LABELS, type BookFace } from '../../data/library';
import { defaultQuadForAspect, quadToAspectRatio, warpPerspective, type Quad } from '../../lib/perspective';`,
`import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Flashlight, RefreshCw, X } from 'lucide-react';
import { FACE_ASPECTS, FACE_LABELS, type BookFace } from '../../data/library';
import { defaultQuadForAspect, detectBookQuad, quadSimilarity, quadToAspectRatio, warpPerspective, type Quad } from '../../lib/perspective';`);

s=s.replace(
`type Props = {
  face: BookFace;
  onClose: () => void;
  onCapture: (blob: Blob) => Promise<void> | void;
  onCaptureAndIdentify?: (blob: Blob) => Promise<void> | void;
};`,
`type Props = {
  face: BookFace;
  onClose: () => void;
  onCapture: (blob: Blob) => Promise<void> | void;
  onCaptureAndIdentify?: (blob: Blob) => Promise<void> | void;
};`);

s=s.replace(
`  const [phase, setPhase] = useState<Phase>('captura');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 1000, height: 1400 });
  const [viewSize, setViewSize] = useState({ width: 320, height: 440 });
  const [quad, setQuad] = useState<Quad | null>(null);
  const [activeCorner, setActiveCorner] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [sourceMode, setSourceMode] = useState<'camera' | 'file'>('camera');`,
`  const [phase, setPhase] = useState<Phase>('captura');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 1000, height: 1400 });
  const [viewSize, setViewSize] = useState({ width: 320, height: 440 });
  const [quad, setQuad] = useState<Quad | null>(null);
  const [activeCorner, setActiveCorner] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [sourceMode, setSourceMode] = useState<'camera' | 'file'>('camera');
  const [captureMode, setCaptureMode] = useState<'manual' | 'auto'>('manual');
  const [liveQuad, setLiveQuad] = useState<Quad | null>(null);
  const [autoLock, setAutoLock] = useState(false);
  const [flyRect, setFlyRect] = useState<{ src: string; from: DOMRect; to: { x: number; y: number; w: number; h: number } } | null>(null);
  const stableSinceRef = useRef<number | null>(null);
  const lastLiveQuadRef = useRef<Quad | null>(null);
  const autoCaptureRef = useRef(false);
  const cropAreaRef = useRef<HTMLDivElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);`);

fs.writeFileSync('src/components/library/BookFaceScanner.tsx',s); console.log('ok');
