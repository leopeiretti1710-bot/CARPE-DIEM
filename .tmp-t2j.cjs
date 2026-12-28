const fs=require('fs');
let s=fs.readFileSync('src/components/RoomApp.tsx','utf8');

s=s.replace(`  const [dayDate] = useState<string>(new Date().toISOString().slice(0,10));
  const [dayMode, setDayMode] = useState<'rapida' | 'organizar'>('rapida');
  const [dayTitle, setDayTitle] = useState('');
  const [dayNotes, setDayNotes] = useState('');
  const [showDayCard, setShowDayCard] = useState(false);`, ``);

s=s.replace(`  const addEvent = useLibraryStore((s) => s.addEvent);
  const deleteEvent = useLibraryStore((s) => s.deleteEvent);`, `  const addEvent = useLibraryStore((s) => s.addEvent);`);

const old = `  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = useRoomStore.getState();
      const curMonth = st.calendarViewMonth;
      const [y, m] = curMonth.split('-').map(Number);
      if (id === 'cal-today') {
        const d = new Date();
        const today = d.toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('month');
        setShowDayCard(false);
      } else if (id === 'cal-prev' || id === 'cal-next') {
        const delta = id === 'cal-next' ? 1 : -1;
        const nd = new Date(y, (m - 1) + delta, 1);
        const nextMonth = \`\${nd.getFullYear()}-\${String(nd.getMonth() + 1).padStart(2,'0')}\`;
        st.setCalendarViewMonth(nextMonth);
        // keep cursor in viewed month
        const dayNum = Math.min(Number(st.calendarCursor.slice(8,10)) || 1, new Date(nd.getFullYear(), nd.getMonth()+1, 0).getDate());
        st.setCalendarCursor(\`\${nextMonth}-\${String(dayNum).padStart(2,'0')}\`);
        setShowDayCard(false);
      } else if (id === 'cal-add') {
        st.setCalendarView('day');
        setDayMode('rapida');
        setShowDayCard(true);
      } else if (id === 'cal-plan') {
        st.setCalendarView('day');
        setDayMode('organizar');
        setShowDayCard(true);
      } else if (id === 'open-day') {
        st.setCalendarView('day');
        setShowDayCard(true);
      } else if (id === 'lib-add') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setInspectorId(b.id); setFocusMode('libro'); })();
      } else if (id === 'lib-scan') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setScanner({bookId:b.id, face:'spine'}); })();
      } else if (id === 'book-faces' || id === 'book-notes' || id === 'book-frags' || id === 'book-settings') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: id }));
      } else if (id === 'book-mode') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: 'book-mode' }));
      } else if (id === 'lib-search') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'search' }));
      } else if (id === 'lib-filter') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'filter' }));
      }
    };`;

const neu = `  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = useRoomStore.getState();
      const curMonth = st.calendarViewMonth;
      const [y, m] = curMonth.split('-').map(Number);
      if (id === 'cal-today') {
        const d = new Date();
        const today = d.toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarView('month');
      } else if (id === 'cal-prev' || id === 'cal-next') {
        const delta = id === 'cal-next' ? 1 : -1;
        const nd = new Date(y, (m - 1) + delta, 1);
        const nextMonth = \`\${nd.getFullYear()}-\${String(nd.getMonth() + 1).padStart(2,'0')}\`;
        st.setCalendarViewMonth(nextMonth);
        const dayNum = Math.min(Number(st.calendarCursor.slice(8,10)) || 1, new Date(nd.getFullYear(), nd.getMonth()+1, 0).getDate());
        st.setCalendarCursor(\`\${nextMonth}-\${String(dayNum).padStart(2,'0')}\`);
        st.setCalendarView('month');
      } else if (id === 'cal-add') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarDayMode('quick');
        st.setCalendarView('day');
      } else if (id === 'cal-plan') {
        const today = new Date().toISOString().slice(0,10);
        st.setCalendarCursor(today);
        st.setCalendarViewMonth(today.slice(0,7));
        st.setCalendarDayMode('plan');
        st.setCalendarView('day');
      } else if (id === 'open-day') {
        st.setCalendarView('day');
      } else if (id === 'lib-add') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setInspectorId(b.id); setFocusMode('libro'); })();
      } else if (id === 'lib-scan') {
        void (async()=>{ const b = await useLibraryStore.getState().createBook(); setScanner({bookId:b.id, face:'spine'}); })();
      } else if (id === 'book-faces' || id === 'book-notes' || id === 'book-frags' || id === 'book-settings') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: id }));
      } else if (id === 'book-mode') {
        window.dispatchEvent(new CustomEvent('inspector-tab', { detail: 'book-mode' }));
      } else if (id === 'lib-search') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'search' }));
      } else if (id === 'lib-filter') {
        window.dispatchEvent(new CustomEvent('library-action-ui', { detail: 'filter' }));
      }
    };`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);

s=s.replace(
`  const dayEvents = useMemo(() => events.filter((e) => e.event_date === dayDate), [events, dayDate]);`, ``);

const start = s.indexOf("{focusMode === 'calendario' && showDayCard && (");
const end = s.indexOf("{shopOpen && <FurnitureShopModal");
if(start> -1 && end>start){
  s = s.slice(0,start) + s.slice(end);
}
s=s.replace(`onOpenCalendar={() => { setFocusMode('calendario'); setShowDayCard(false); setPanel(null); }}`,
`onOpenCalendar={() => { setFocusMode('calendario'); useRoomStore.getState().setCalendarView('month'); setPanel(null); }}`);
fs.writeFileSync('src/components/RoomApp.tsx',s); console.log('ok');
