import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';

const MESES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];
const DIAS = ['Lun', 'Mar', 'Mi?', 'Jue', 'Vie', 'S?b', 'Dom'];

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

  useEffect(() => { void syncFromCloud(); }, [syncFromCloud]);

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const total = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const day = i - offset + 1;
      return day >= 1 && day <= daysInMonth ? day : null;
    });
  }, [year, month]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  const monthEvents = events.filter((e) => e.event_date.startsWith(monthPrefix));
  const selectedEvents = selectedDate ? events.filter((e) => e.event_date === selectedDate) : [];

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelectedDate(null);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-end">
      <div className="pointer-events-auto panel-scroll m-2 flex h-[min(82dvh,760px)] w-[min(480px,calc(100vw-16px))] flex-col overflow-hidden rounded-3xl bg-[#FBF7FA]/97 shadow-2xl sm:m-4 sm:mt-20">
        <div className="flex items-center gap-2 border-b border-[#EADDE9] px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F4EFF9] text-[#7B5A93]">
            <CalendarDays size={21} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#4A3846]">Calendario mensual</h2>
            <p className="text-xs text-[#8A7A86]">Tus eventos y recordatorios</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6E5C69]" aria-label="Cerrar calendario">
            <X size={19} />
          </button>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <button type="button" onClick={() => shiftMonth(-1)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white" aria-label="Mes anterior"><ChevronLeft size={20} /></button>
          <p className="text-base font-semibold text-[#5C4A58]">{MESES[month]} {year}</p>
          <button type="button" onClick={() => shiftMonth(1)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white" aria-label="Mes siguiente"><ChevronRight size={20} /></button>
        </div>

        <div className="px-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8A7A86]">
            {DIAS.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <div key={`e-${i}`} className="aspect-square" />;
              const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const has = monthEvents.some((e) => e.event_date === date);
              const selected = selectedDate === date;
              return (
                <button key={date} type="button" onClick={() => setSelectedDate(date)}
                  className={`relative flex min-h-[44px] aspect-square items-center justify-center rounded-xl text-sm font-medium ${selected ? 'bg-[#E9D7EF] text-[#5C3E63]' : 'bg-white text-[#5C4A58] hover:bg-[#F6EEF8]'}`}>
                  {day}
                  {has && <span className="absolute bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#D48BC2]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex-1 overflow-auto border-t border-[#EADDE9] px-4 py-4">
          {!selectedDate ? (
            <p className="text-sm text-[#8A7A86]">Toc? un d?a del calendario para ver o agregar eventos.</p>
          ) : (
            <div>
              <p className="text-sm font-semibold text-[#5C4A58]">Eventos del {selectedDate}</p>
              <div className="mt-3 space-y-2">
                {selectedEvents.length === 0 && <p className="text-sm text-[#8A7A86]">No hay eventos para este d?a.</p>}
                {selectedEvents.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-2 rounded-2xl bg-white px-3 py-2 shadow-sm">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#5C4A58]">{ev.title}</p>
                      {ev.notes && <p className="text-xs text-[#8A7A86]">{ev.notes}</p>}
                    </div>
                    <button type="button" onClick={() => void deleteEvent(ev.id)} className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A05A74]" aria-label="Eliminar evento"><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2 rounded-2xl bg-white p-3 shadow-sm">
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="T?tulo del evento" className="min-h-[44px] w-full rounded-xl border border-[#ECDDEC] px-3 text-sm outline-none" />
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nota (opcional)" className="min-h-[44px] w-full rounded-xl border border-[#ECDDEC] px-3 text-sm outline-none" />
                <button type="button" onClick={async () => { if (!selectedDate || !title.trim()) return; await addEvent({ title: title.trim(), event_date: selectedDate, notes: notes.trim() }); setTitle(''); setNotes(''); }} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EFD9F1] px-4 text-sm font-semibold text-[#6A4E63]">
                  <Plus size={16} /> Agregar evento
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
