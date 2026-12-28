const fs=require('fs');
let s=fs.readFileSync('src/components/RoomApp.tsx','utf8');

// remove day state
s=s.replace(`  const [dayDate] = useState<string>(new Date().toISOString().slice(0,10));
  const [dayMode, setDayMode] = useState<'rapida' | 'organizar'>('rapida');
  const [dayTitle, setDayTitle] = useState('');
  const [dayNotes, setDayNotes] = useState('');
  const [showDayCard, setShowDayCard] = useState(false);`, ``);

// update calendar-action handler
const old=`    const handler = (ev: any) => {
      const action = ev.detail as string;
      if (action === 'cal-prev') {
        st.setCalendarViewMonth(addMonths(curMonth, -1));
      } else if (action === 'cal-next') {
        st.setCalendarViewMonth(addMonths(curMonth, 1));
      } else if (action === 'cal-today') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
      } else if (action === 'cal-add') {
        // abrir sheet rápido en fecha de hoy
        setDayDate(new Date().toISOString().slice(0,10));
        setDayMode('rapida');
        setShowDayCard(true);
      } else if (action === 'cal-plan') {
        setDayDate(new Date().toISOString().slice(0,10));
        setDayMode('organizar');
        setShowDayCard(true);
      } else if (action === 'open-day') {
        setDayDate(st.calendarCursor);
        setShowDayCard(true);
      }
    };`;
const neu=`    const handler = (ev: any) => {
      const action = ev.detail as string;
      if (action === 'cal-prev') {
        st.setCalendarViewMonth(addMonths(curMonth, -1));
        st.setCalendarView('month');
      } else if (action === 'cal-next') {
        st.setCalendarViewMonth(addMonths(curMonth, 1));
        st.setCalendarView('month');
      } else if (action === 'cal-today') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('month');
      } else if (action === 'cal-add') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('day');
        st.setCalendarDayMode('quick');
      } else if (action === 'cal-plan') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('day');
        st.setCalendarDayMode('plan');
      } else if (action === 'open-day') {
        st.setCalendarView('day');
      }
    };`;
if(!s.includes(old)) throw new Error('nf handler');
s=s.replace(old,neu);

// remove dayEvents and sheet
const old2 = `  const dayEvents = useMemo(() => events.filter((e) => e.event_date === dayDate), [events, dayDate]);

  const deleteEvent = useLibraryStore((s) => s.deleteEvent);`;
const neu2 = `  const deleteEvent = useLibraryStore((s) => s.deleteEvent);`;
if(s.includes(old2)) s=s.replace(old2,neu2);
else {
  // maybe different
  s=s.replace(`  const dayEvents = useMemo(() => events.filter((e) => e.event_date === dayDate), [events, dayDate]);`, '');
}

const start = s.indexOf("{focusMode === 'calendario' && showDayCard && (");
const end = s.indexOf("{shopOpen && <FurnitureShopModal");
if(start> -1 && end>start){
  s = s.slice(0,start) + s.slice(end);
} else {
  throw new Error('nf day card');
}

s=s.replace(
`onOpenCalendar={() => { setFocusMode('calendario'); setShowDayCard(false); setPanel(null); }}`,
`onOpenCalendar={() => { setFocusMode('calendario'); useRoomStore.getState().setCalendarView('month'); setPanel(null); }}`
);

fs.writeFileSync('src/components/RoomApp.tsx', s);
console.log('ok');
