import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Box, CalendarDays, Palette } from 'lucide-react';

type Props = {
  onFinish: () => void;
  initialStep?: number;
};

type Step = {
  title: string;
  icon: typeof Box;
  desktop: ReactNode;
  mobile: ReactNode;
};

const STEPS: Step[] = [
  {
    title: 'Tu rincón 3D',
    icon: Box,
    desktop: 'Carpe Diem es tu oficina personal en 3D. Arrastrá con el mouse para girar la vista y usá la rueda para acercar o alejar.',
    mobile: 'Carpe Diem es tu oficina personal en 3D. Arrastrá con un dedo para girar y pellizcá para acercar o alejar.',
  },
  {
    title: 'Biblioteca interactiva',
    icon: BookOpen,
    desktop: 'Hacé clic en la biblioteca para sumar libros en 3D, subir o escanear tapas y lomos, y guardar notas o fragmentos por página.',
    mobile: 'Tocá la biblioteca para sumar libros en 3D, escanear tapas y lomos con la cámara, y guardar notas o fragmentos por página.',
  },
  {
    title: 'Calendario en vivo',
    icon: CalendarDays,
    desktop: 'Hacé clic en el calendario de la pared para cambiar de mes, cargar eventos rápidos o planificar tus prioridades y bloques del día.',
    mobile: 'Tocá el calendario de la pared para cambiar de mes, cargar eventos rápidos o planificar tus prioridades y bloques del día.',
  },
  {
    title: 'Menú y decoración',
    icon: Palette,
    desktop: (
      <>
        Abrí el menú en la esquina inferior: en <strong>Tienda</strong> sumás muebles, y dentro de <strong>Editar</strong> cambiás <strong>Luz</strong>, <strong>Pared y piso</strong> o reiniciás la habitación.
      </>
    ),
    mobile: (
      <>
        Girá el aro inferior (tipo MP3) para elegir una opción y tocá el centro para abrir. Dentro de <strong>Editar</strong> cambiás <strong>Luz</strong>, <strong>Pared y piso</strong> o reiniciás el cuarto.
      </>
    ),
  },
];

export function OnboardingTutorial({ onFinish, initialStep = 1 }: Props) {
  const [step, setStep] = useState(() => Math.min(Math.max(1, initialStep), STEPS.length));
  // Inicialización sincrónica para evitar error de SSR y flash del layout de PC en celular.
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 767px)').matches,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(max-width: 767px)');
    const apply = () => setIsMobile(mql.matches);
    apply();
    mql.addEventListener?.('change', apply);
    return () => mql.removeEventListener?.('change', apply);
  }, []);

  const next = () => {
    if (step >= STEPS.length) onFinish();
    else setStep((s) => Math.min(s + 1, STEPS.length));
  };
  const prev = () => setStep((s) => Math.max(1, s - 1));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const current = STEPS[step - 1];
  const Icon = current.icon;
  const isLast = step === STEPS.length;

  return (
    <div className="pointer-events-none fixed inset-0 z-[45]" role="dialog" aria-label="Tutorial de bienvenida">
      <div
        className={
          isMobile
            ? 'pointer-events-auto absolute bottom-[calc(92px+env(safe-area-inset-bottom))] left-1/2 w-[calc(100vw-24px)] max-w-sm -translate-x-1/2 rounded-2xl px-3.5 py-3'
            : 'pointer-events-auto absolute bottom-6 left-1/2 w-[420px] max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-2xl p-4'
        }
        style={{ backgroundColor: '#FAF4EC', border: '1px solid #D9CBB8', boxShadow: '0 2px 0 #CBBBA6', color: '#3B2F2A' }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: '#F3E5D6', color: '#C96D52' }}
          >
            <Icon size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold leading-tight sm:text-base">{current.title}</h2>
          </div>
          <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: '#F1E3D5', color: '#8A6A5A' }}>
            {step}/{STEPS.length}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className="h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none"
              style={{ backgroundColor: i + 1 <= step ? '#C96D52' : '#E4D6C6' }}
            />
          ))}
        </div>

        <p className={`${isMobile ? 'mt-2 text-xs' : 'mt-2.5 text-sm'} leading-relaxed`} style={{ color: '#5A483F' }}>
          {isMobile ? current.mobile : current.desktop}
        </p>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onFinish}
            className="min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-transform active:scale-[0.99] motion-reduce:transition-none"
            style={{ color: '#8A6A5A' }}
          >
            Saltar
          </button>
          <div className="ml-auto flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={prev}
                className="min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold transition-transform active:scale-[0.99] motion-reduce:transition-none sm:text-sm"
                style={{ backgroundColor: '#FFF9F3', borderColor: '#D9CBB8', color: '#3B2F2A' }}
              >
                Anterior
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="min-h-[44px] rounded-xl px-4 text-xs font-semibold transition-transform active:scale-[0.99] motion-reduce:transition-none sm:text-sm"
              style={{ backgroundColor: '#C96D52', color: '#FFF8F3' }}
            >
              {isLast ? 'Empezar' : 'Siguiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
