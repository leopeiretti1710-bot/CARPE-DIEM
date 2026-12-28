const fs=require('fs');
let s=fs.readFileSync('src/store/useRoomStore.ts','utf8');
s=s.replace(
`  calendarView: 'month' | 'day';
  calendarHoveredDate: string | null;`,
`  calendarView: 'month' | 'day';
  calendarHoveredDate: string | null;
  calendarDayMode: 'quick' | 'plan';`
);
s=s.replace(
`  setCalendarHoveredDate: (date: string | null) => void;`,
`  setCalendarHoveredDate: (date: string | null) => void;
  setCalendarDayMode: (mode: 'quick' | 'plan') => void;`
);
s=s.replace(
`  calendarView: 'month',
  calendarHoveredDate: null,`,
`  calendarView: 'month',
  calendarHoveredDate: null,
  calendarDayMode: 'quick',`
);
s=s.replace(
`  setCalendarView: (calendarView) => set({ calendarView }),
  setCalendarHoveredDate: (calendarHoveredDate) => set({ calendarHoveredDate }),`,
`  setCalendarView: (calendarView) => set({ calendarView }),
  setCalendarHoveredDate: (calendarHoveredDate) => set({ calendarHoveredDate }),
  setCalendarDayMode: (calendarDayMode) => set({ calendarDayMode }),`
);
fs.writeFileSync('src/store/useRoomStore.ts',s); console.log('ok');
