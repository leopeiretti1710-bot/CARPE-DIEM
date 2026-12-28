const fs=require('fs');
let s=fs.readFileSync('src/components/RoomApp.tsx','utf8');

const old = `  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = useRoomStore.getState();
      const curMonth = st.calendarViewMonth;
      const [y, m] = curMonth.split('-').map(Number);
      if (id === 'cal-today') {`;
if(!s.includes(old)) throw new Error('nf');
const neu = `  useEffect(() => {
    const openBook = (e: Event) => {
      const { bookId } = (e as CustomEvent<{bookId:string}>).detail || {};
      if (!bookId) return;
      setInspectorId(bookId);
      setFocusMode('libro');
    };
    const openScanner = (e: Event) => {
      const d = (e as CustomEvent<{bookId:string; face:'spine'|'cover'}>).detail;
      if (!d?.bookId) return;
      setScanner({ bookId: d.bookId, face: d.face || 'spine' });
    };
    window.addEventListener('open-book', openBook as EventListener);
    window.addEventListener('open-book-scanner', openScanner as EventListener);
    return () => {
      window.removeEventListener('open-book', openBook as EventListener);
      window.removeEventListener('open-book-scanner', openScanner as EventListener);
    };
  }, [setFocusMode]);

  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = useRoomStore.getState();
      const curMonth = st.calendarViewMonth;
      const [y, m] = curMonth.split('-').map(Number);
      if (id === 'cal-today') {`;
s=s.replace(old, neu);
fs.writeFileSync('src/components/RoomApp.tsx',s); console.log('ok');
