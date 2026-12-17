import { Sun, Sunset, Moon, RotateCcw, Home, Pencil } from 'lucide-react';
import { useRoomStore, type LightTheme } from '../../store/useRoomStore';

const THEME_OPTIONS: { value: LightTheme; label: string; icon: typeof Sun }[] = [
  { value: 'dia', label: 'Día suave', icon: Sun },
  { value: 'tarde', label: 'Tarde cálida', icon: Sunset },
  { value: 'noche', label: 'Noche', icon: Moon },
];

export function TopBar() {
  const mode = useRoomStore((s) => s.mode);
  const lightTheme = useRoomStore((s) => s.lightTheme);
  const setMode = useRoomStore((s) => s.setMode);
  const setLightTheme = useRoomStore((s) => s.setLightTheme);
  const resetRoom = useRoomStore((s) => s.resetRoom);

  const handleReset = () => {
    const ok = window.confirm('¿Reiniciar la habitación a su estado inicial? Se perderán los cambios actuales.');
    if (ok) resetRoom();
  };

  return (
    <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-white/90 px-3 py-2 shadow-md backdrop-blur">
        <span className="mr-1 hidden text-sm font-semibold text-[#6B4F5F] sm:inline">Mi oficina</span>
        <ModeButton
          active={mode === 'habitacion'}
          onClick={() => setMode('habitacion')}
          icon={<Home size={16} />}
          label="Habitación"
        />
        <ModeButton
          active={mode === 'editar'}
          onClick={() => setMode('editar')}
          icon={<Pencil size={16} />}
          label="Editar"
        />
      </div>

      <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl bg-white/90 px-3 py-2 shadow-md backdrop-blur">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[#8A6F80]">Luz</span>
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = lightTheme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setLightTheme(opt.value)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#F4DFF5] text-[#5C3D52] shadow-inner'
                  : 'text-[#7A6672] hover:bg-[#F8F1F8]'
              }`}
              aria-pressed={active}
              title={opt.label}
            >
              <Icon size={15} />
              <span className="hidden md:inline">{opt.label}</span>
            </button>
          );
        })}
        <div className="mx-1 h-6 w-px bg-[#ECDDEB]" />
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-[#8A5A6A] transition-colors hover:bg-[#FFF0F3]"
          title="Volver a la distribución inicial"
        >
          <RotateCcw size={15} />
          <span className="hidden sm:inline">Reiniciar</span>
        </button>
      </div>
    </header>
  );
}

function ModeButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
        active ? 'bg-[#92E9E3] text-[#1F5C58] shadow-inner' : 'text-[#6E6570] hover:bg-[#F3F0F3]'
      }`}
      aria-pressed={active}
    >
      {icon}
      {label}
    </button>
  );
}
