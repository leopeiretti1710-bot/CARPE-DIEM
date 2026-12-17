import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarPanel({ onClose }: { onClose: () => void }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');

  const events = useLibraryStore((s) => s.events);
  const addEvent = useLibraryStore((s) => s.addEvent);
  const deleteEvent = useLibraryStore((s) => s.deleteEvent);
  const syncFromCloud = useLibraryStore((s) => s.syncFromCloud);

  useEffect(() => {
    void syncFromCloud();
  }, [syncFromCloud]);

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const total = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const day = i - offset + 1;
      if (day < 1 || day > daysInMonth) return null;
      return {
        day,
        date: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    });
  }, [year, month]);

  const dayEvents = events.filter((event) => event.event_date === selectedDate);

  const shift = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
    setSelectedDate(null);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/45 sm:items-center">
      <div className="sheet-safe flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#FBF7FA] shadow-2xl sm:h-[88dvh] sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-[#EADDE9] px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F4EFF9] text-[#7B5A93]">
            <CalendarDays size={21} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#4A3846]">Calendario mensual</h2>
            <p className="text-xs text-[#8A7A86]">Tus eventos y recordatorios</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6E5C69]"
            aria-label="Cerrar calendario"
          >
            <X size={19} />
          </button>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => shift(-1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white"
            aria-label="Mes anterior"
          >
            <ChevronLeft size={20} />
          </button>
          <p className="text-base font-bold text-[#5C4A58]">
            {MESES[month]} {year}
          </p>
          <button
            type="button"
            onClick={() => shift(1)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white"
            aria-label="Mes siguiente"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 px-3 text-center text-[11px] font-bold text-[#A08F9B]">
          {DIAS.map((dia) => (
            <span key={dia}>{dia}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 px-3 py-2">
          {cells.map((cell, index) => {
            if (!cell) return <span key={index} />;
            const hasEvent = events.some((event) => event.event_date === cell.date);
            const isToday = cell.date === new Date().toISOString().slice(0, 10);
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDate(cell.date)}
                className={`relative flex min-h-[44px] items-center justify-center rounded-xl text-sm ${
                  selectedDate === cell.date
                    ? 'bg-[#7B5A93] font-bold text-white'
                    : isToday
                      ? 'bg-[#F4EFF9] font-bold text-[#7B5A93]'
                      : 'bg-white text-[#6E5C69]'
                }`}
              >
                {cell.day}
                {hasEvent && (
                  <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-[#F07A7A]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-[#EADDE9] px-4 py-3">
          {selectedDate ? (
            <>
              <p className="text-sm font-bold text-[#5C4A58]">Eventos del {selectedDate}</p>
              <div className="mt-2 flex gap-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Nuevo evento"
                  className="min-h-[44px] flex-1 rounded-xl border border-[#EADDE9] bg-white px-3 text-sm"
                />
                <button
                  type="button"
                  disabled={!title.trim()}
                  onClick={() => {
                    void addEvent({ title: title.trim(), event_date: selectedDate, notes: notes.trim() });
                    setTitle('');
                    setNotes('');
                  }}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#7B5A93] px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Plus size={16} /> Agregar
                </button>
              </div>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas (opcional)"
                className="mt-2 min-h-[44px] w-full rounded-xl border border-[#EADDE9] bg-white px-3 text-sm"
              />
              <div className="mt-3 space-y-2">
                {dayEvents.map((event) => (
                  <div key={event.id} className="flex items-center gap-2 rounded-xl bg-white p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#4A3846]">{event.title}</p>
                      {event.notes && <p className="truncate text-xs text-[#8A7A86]">{event.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteEvent(event.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFF0F3] text-[#B85C6A]"
                      aria-label="Eliminar evento"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {dayEvents.length === 0 && (
                  <p className="text-center text-sm text-[#9A8793]">Sin eventos para este día.</p>
                )}
              </div>
            </>
          ) : (
            <p className="text-center text-sm text-[#9A8793]">
              Tocá un día del calendario para ver o agregar eventos.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
