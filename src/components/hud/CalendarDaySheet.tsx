import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useLibraryStore } from '../../store/useLibraryStore';
import { useRoomStore } from '../../store/useRoomStore';
import type { CalendarEvent } from '../../data/library';

function formatLongDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const raw = date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function shiftDate(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, (d || 1) + delta);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function blockLabel(v?: string) {
  if (v === 'task') return 'Tarea';
  if (v === 'focus') return 'Foco';
  return 'Evento';
}
function priorityLabel(v?: string) {
  if (v === 'high') return 'Alta';
  if (v === 'low') return 'Baja';
  return 'Normal';
}

export function CalendarDaySheet() {
  const selectedDate = useRoomStore((s) => s.calendarCursor);
  const setCalendarCursor = useRoomStore((s) => s.setCalendarCursor);
  const setCalendarView = useRoomStore((s) => s.setCalendarView);
  const calendarDayMode = useRoomStore((s) => s.calendarDayMode);
  const setCalendarDayMode = useRoomStore((s) => s.setCalendarDayMode);

  const events = useLibraryStore((s) => s.events);
  const addEvent = useLibraryStore((s) => s.addEvent);
  const updateEvent = useLibraryStore((s) => s.updateEvent);
  const deleteEvent = useLibraryStore((s) => s.deleteEvent);
  const dailyNotes = useLibraryStore((s) => s.dailyNotes);
  const upsertDailyNote = useLibraryStore((s) => s.upsertDailyNote);
  const userId = useLibraryStore((s) => s.userId);

  const dayEvents = useMemo(
    () => events
      .filter((e) => e.event_date === selectedDate)
      .sort((a, b) => (a.event_time ?? '99:99').localeCompare(b.event_time ?? '99:99') || (a.created_at ?? '').localeCompare(b.created_at ?? '')),
    [events, selectedDate],
  );

  const note = useMemo(() => dailyNotes.find((n) => n.note_date === selectedDate && n.user_id === userId) ?? null, [dailyNotes, selectedDate, userId]);
  const [priorities, setPriorities] = useState<string[]>(['', '', '']);
  const [summary, setSummary] = useState('');

  useEffect(() => {
    const p = note?.priorities ?? ['', '', ''];
    setPriorities([p[0] ?? '', p[1] ?? '', p[2] ?? '']);
    setSummary(note?.summary_note ?? '');
  }, [note?.id, selectedDate]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void upsertDailyNote(selectedDate, { priorities, summary_note: summary });
    }, 450);
    return () => window.clearTimeout(t);
  }, [priorities, summary, selectedDate, upsertDailyNote]);

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<'low'|'normal'|'high'>('normal');
  const [blockType, setBlockType] = useState<'event'|'task'|'focus'>('event');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    const t = title.trim();
    if (!t) {
      setFormError('Escribí un título para agregar el evento.');
      return;
    }
    if (!['low', 'normal', 'high'].includes(priority) || !['event', 'task', 'focus'].includes(blockType)) {
      setFormError('Revisá la prioridad y el tipo de bloqueo.');
      return;
    }
    setFormError(null);
    try {
      // Local-first: el store actualiza estado + localStorage al instante y sincroniza con Supabase en segundo plano.
      await addEvent({
        title: t,
        event_date: selectedDate,
        notes: notes.trim(),
        event_time: time || null,
        priority,
        block_type: blockType,
        completed: false,
      });
      setTitle('');
      setTime('');
      setNotes('');
      setPriority('normal');
      setBlockType('event');
    } catch (err) {
      setFormError(err instanceof Error ? `No se pudo guardar el evento: ${err.message}` : 'No se pudo guardar el evento. Probá de nuevo.');
    }
  };

  const groups = {
    morning: dayEvents.filter((e) => (e.event_time ?? '') < '12:00'),
    afternoon: dayEvents.filter((e) => (e.event_time ?? '') >= '12:00' && (e.event_time ?? '') < '18:00'),
    night: dayEvents.filter((e) => (e.event_time ?? '') >= '18:00' || !e.event_time),
  };

  const renderEvent = (ev: CalendarEvent) => (
    <div key={ev.id} className="rounded-2xl border bg-white/90 px-3 py-2" style={{ borderColor: 'rgba(255,255,255,0.55)', background: 'rgba(255,255,255,0.30)' }}>
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={!!ev.completed}
          onChange={(e) => void updateEvent(ev.id, { completed: e.target.checked })}
          className="mt-1 h-4 w-4"
          aria-label={`Marcar ${ev.title}`}
        />
        <div className="min-w-0 flex-1">
          <input
            value={ev.title}
            onChange={(e) => void updateEvent(ev.id, { title: e.target.value })}
            className="w-full bg-transparent text-sm font-semibold outline-none"
            style={{ color: ev.completed ? '#9A8C84' : '#3B2F2A', textDecoration: ev.completed ? 'line-through' : 'none' }}
          />
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]" style={{ color: '#7A6257' }}>
            <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>{ev.event_time || 'Sin hora'}</span>
            <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>{blockLabel(ev.block_type)}</span>
            <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>{priorityLabel(ev.priority)}</span>
          </div>
        </div>
        <button type="button" onClick={() => void deleteEvent(ev.id)} className="rounded-lg p-2" style={{ color: '#A05A4E' }} aria-label="Borrar">
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );

  const glass = {
    panel: {
      background: 'linear-gradient(160deg, rgba(255,251,246,0.80), rgba(246,232,220,0.50))',
      border: '1px solid rgba(255,255,255,0.68)',
      boxShadow: '0 20px 45px rgba(74,52,38,0.16), inset 0 1px 0 rgba(255,255,255,0.9)',
      backdropFilter: 'blur(18px)',
      WebkitBackdropFilter: 'blur(18px)',
      color: '#3B2F2A',
    } as CSSProperties,
    softBtn: { background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#5A433A' } as CSSProperties,
    field: { background: 'rgba(255,255,255,0.52)', border: '1px solid rgba(255,255,255,0.65)', color: '#3B2F2A' } as CSSProperties,
  };

  return (
    <div className="h-full w-full overflow-hidden rounded-[24px]" style={{ ...glass.panel, animation: 'calendar-sheet-in 240ms ease-out both' }}>
      <div className="px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.45)', background: 'linear-gradient(180deg, rgba(255,252,248,0.55), rgba(255,252,248,0.10))' }}>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setCalendarView('month')} className="min-h-[36px] rounded-xl px-3 text-xs font-semibold" style={glass.softBtn}>← Ver mes</button>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setCalendarCursor(shiftDate(selectedDate, -1))} className="flex h-9 w-9 items-center justify-center rounded-full" style={glass.softBtn} aria-label="Día anterior"><ChevronLeft size={16} /></button>
            <button type="button" onClick={() => setCalendarCursor(shiftDate(selectedDate, 1))} className="flex h-9 w-9 items-center justify-center rounded-full" style={glass.softBtn} aria-label="Día siguiente"><ChevronRight size={16} /></button>
          </div>
        </div>
        <p className="mt-2.5 text-[14px] font-semibold leading-snug tracking-[-0.01em]" style={{ color: '#3B2F2A' }}>{formatLongDate(selectedDate)}</p>
        <div className="mt-2.5 flex gap-2">
          <button type="button" onClick={() => setCalendarDayMode('quick')} className="min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-all" style={calendarDayMode === 'quick' ? { background: 'linear-gradient(135deg, #C96D52, #D8846B)', color: '#FFF8F3', boxShadow: '0 8px 16px rgba(201,109,82,0.2)' } : glass.softBtn}>Rápida</button>
          <button type="button" onClick={() => setCalendarDayMode('plan')} className="min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-all" style={calendarDayMode === 'plan' ? { background: 'linear-gradient(135deg, #C96D52, #D8846B)', color: '#FFF8F3', boxShadow: '0 8px 16px rgba(201,109,82,0.2)' } : glass.softBtn}>Organizar día</button>
        </div>
      </div>

      <div className="h-[calc(100%-126px)] overflow-auto px-3 py-3">
        {calendarDayMode === 'quick' && (
          <div className="space-y-2 rounded-2xl border bg-white/70 p-3" style={{ borderColor: 'rgba(255,255,255,0.55)', background: 'rgba(255,255,255,0.30)' }}>
            <div className="flex gap-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submit(); } }} placeholder="Título..." className="min-h-[42px] flex-1 rounded-xl border px-3 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }} />
              <button type="button" onClick={() => void submit()} className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-semibold transition-transform hover:brightness-105 active:scale-[0.98]" style={{ background: 'linear-gradient(135deg, #C96D52, #D8846B)', color: '#FFF8F3', boxShadow: '0 8px 16px rgba(201,109,82,0.2)' }}>
                <Plus size={15} /> Agregar
              </button>
            </div>
            {formError && (
              <p role="alert" className="rounded-xl border border-red-400 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="min-h-[40px] rounded-xl border px-2 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }} />
              <select value={priority} onChange={(e) => setPriority(e.target.value as 'low'|'normal'|'high')} className="min-h-[40px] rounded-xl border px-2 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }}>
                <option value="low">Baja</option>
                <option value="normal">Normal</option>
                <option value="high">Alta</option>
              </select>
              <select value={blockType} onChange={(e) => setBlockType(e.target.value as 'event'|'task'|'focus')} className="min-h-[40px] rounded-xl border px-2 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }}>
                <option value="event">Evento</option>
                <option value="task">Tarea</option>
                <option value="focus">Foco</option>
              </select>
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nota (opcional)" className="min-h-[40px] w-full rounded-xl border px-3 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }} />
          </div>
        )}

        {calendarDayMode === 'plan' && (
          <div className="mt-3 space-y-3 rounded-2xl border bg-white/70 p-3" style={{ borderColor: 'rgba(255,255,255,0.55)', background: 'rgba(255,255,255,0.30)' }}>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#9A8478' }}>3 prioridades</p>
              <div className="space-y-2">
                {priorities.map((p, i) => (
                  <input key={i} value={p} onChange={(e) => { const next=[...priorities]; next[i]=e.target.value; setPriorities(next); }} placeholder={`Prioridad ${i + 1}`} className="min-h-[40px] w-full rounded-xl border px-3 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }} />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#9A8478' }}>Nota de cierre</p>
              <textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Cómo quiero cerrar el día..." rows={3} className="w-full rounded-xl border px-3 py-2 text-sm outline-none" style={{ borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.52)' }} />
            </div>
          </div>
        )}

        <div className="mt-3 space-y-3">
          {calendarDayMode === 'quick' ? (
            dayEvents.length === 0 ? <p className="px-1 text-sm" style={{ color: '#7A6257' }}>No hay eventos para este día.</p> : dayEvents.map(renderEvent)
          ) : (
            ([
              ['Mañana', groups.morning],
              ['Tarde', groups.afternoon],
              ['Noche', groups.night],
            ] as const).map(([label, items]) => (
              <div key={label}>
                <p className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide" style={{ color: '#8A6A5A' }}>{label}</p>
                <div className="space-y-2">
                  {items.length === 0 ? <p className="px-1 text-xs" style={{ color: '#9A877C' }}>Sin bloques.</p> : items.map(renderEvent)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
