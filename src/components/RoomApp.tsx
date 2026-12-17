import { Component, useEffect, type ReactNode } from 'react';
import { RoomCanvas } from './scene/RoomCanvas';
import { TopBar } from './hud/TopBar';
import { BottomCatalog } from './hud/BottomCatalog';
import { ItemContextBar } from './hud/ItemContextBar';
import { useRoomStore, getThemeBackground } from '../store/useRoomStore';

type BoundaryProps = { children: ReactNode };
type BoundaryState = { hasError: boolean; message: string };

class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const message = error instanceof Error ? error.message : 'Error desconocido al renderizar la escena.';
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return <FriendlyFallback title="Ocurrió un problema al cargar la habitación" detail={this.state.message} />;
    }
    return this.props.children;
  }
}

function FriendlyFallback({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#F6EEF4] p-8">
      <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4DFF5] text-2xl">
          🛋️
        </div>
        <h1 className="text-xl font-semibold text-[#5C4A58]">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#7A6A76]">
          {detail ||
            'Tu navegador no pudo inicializar WebGL. Probá actualizar la página, habilitar la aceleración por hardware o abrir la app en un navegador compatible.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-[#92E9E3] px-4 py-2 text-sm font-semibold text-[#1F5C58] hover:bg-[#7EDDD6]"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function KeyboardHandler() {
  const mode = useRoomStore((s) => s.mode);
  const ghost = useRoomStore((s) => s.ghost);
  const rotateGhost = useRoomStore((s) => s.rotateGhost);
  const rotateSelected = useRoomStore((s) => s.rotateSelected);
  const cancelPlacement = useRoomStore((s) => s.cancelPlacement);
  const selectItem = useRoomStore((s) => s.selectItem);
  const selectedId = useRoomStore((s) => s.selectedId);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'editar') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement | null)?.isContentEditable) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (ghost) {
          rotateGhost();
        } else if (selectedId) {
          rotateSelected();
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (ghost) {
          cancelPlacement();
        } else if (selectedId) {
          selectItem(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, ghost, rotateGhost, rotateSelected, cancelPlacement, selectItem, selectedId]);

  return null;
}

export default function RoomApp() {
  const lightTheme = useRoomStore((s) => s.lightTheme);
  const bg = getThemeBackground(lightTheme);
  const webglOk = typeof window !== 'undefined' ? isWebGLAvailable() : true;

  useEffect(() => {
    // Sincronizar color de fondo del body con el tema (evita flash blanco)
    document.body.style.backgroundColor = bg;
  }, [bg]);

  if (!webglOk) {
    return <FriendlyFallback title="WebGL no está disponible" />;
  }

  return (
    <ErrorBoundary>
      <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: bg }}>
        <KeyboardHandler />
        <TopBar />
        <div className="absolute inset-0">
          <RoomCanvas />
        </div>
        <ItemContextBar />
        <BottomCatalog />
        <div className="pointer-events-none absolute left-4 bottom-4 z-10 hidden rounded-xl bg-white/70 px-3 py-1.5 text-[11px] text-[#7A6A76] shadow-sm backdrop-blur sm:block">
          Arrastrá para girar · Rueda para acercar
        </div>
      </div>
    </ErrorBoundary>
  );
}
