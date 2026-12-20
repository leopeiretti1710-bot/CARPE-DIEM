const fs=require('fs');
let s=fs.readFileSync('src/store/useRoomStore.ts','utf8');
const old=`  calendarCursor: string; // YYYY-MM-DD
  calendarViewMonth: string; // YYYY-MM
  calendarView: 'month' | 'day';`;
const neu=`  calendarCursor: string; // YYYY-MM-DD (selectedDate)
  calendarViewMonth: string; // YYYY-MM
  calendarView: 'month' | 'day';
  calendarHoveredDate: string | null;`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);
const old2=`  setCalendarCursor: (date: string) => void;
  setCalendarViewMonth: (month: string) => void;
  setCalendarView: (view: 'month' | 'day') => void;`;
const neu2=`  setCalendarCursor: (date: string) => void;
  setCalendarViewMonth: (month: string) => void;
  setCalendarView: (view: 'month' | 'day') => void;
  setCalendarHoveredDate: (date: string | null) => void;`;
if(!s.includes(old2)) throw new Error('nf2');
s=s.replace(old2,neu2);
const old3=`  calendarCursor: new Date().toISOString().slice(0,10),
  calendarViewMonth: new Date().toISOString().slice(0,7),
  calendarView: 'month',`;
const neu3=`  calendarCursor: new Date().toISOString().slice(0,10),
  calendarViewMonth: new Date().toISOString().slice(0,7),
  calendarView: 'month',
  calendarHoveredDate: null,`;
if(!s.includes(old3)) throw new Error('nf3');
s=s.replace(old3,neu3);
const old4=`  setCalendarCursor: (calendarCursor) => set({ calendarCursor, calendarViewMonth: calendarCursor.slice(0,7) }),
  setCalendarViewMonth: (calendarViewMonth) => set({ calendarViewMonth }),
  setCalendarView: (calendarView) => set({ calendarView }),`;
const neu4=`  setCalendarCursor: (calendarCursor) => set({ calendarCursor, calendarViewMonth: calendarCursor.slice(0,7) }),
  setCalendarViewMonth: (calendarViewMonth) => set({ calendarViewMonth }),
  setCalendarView: (calendarView) => set({ calendarView }),
  setCalendarHoveredDate: (calendarHoveredDate) => set({ calendarHoveredDate }),`;
if(!s.includes(old4)) throw new Error('nf4');
s=s.replace(old4,neu4);
fs.writeFileSync('src/store/useRoomStore.ts',s); console.log('ok');
