const fs=require('fs');
let s=fs.readFileSync('src/lib/calendarTexture.ts','utf8');
const old=`export type CalendarTextureOptions = {
  year: number;
  month: number; // 1-12
  events: CalendarEvent[];
  selectedDate?: string | null;
  hoveredDay?: number | null;
};`;
const neu=`export type CalendarTextureOptions = {
  year: number;
  month: number; // 1-12
  events: CalendarEvent[];
  selectedDate?: string | null;
  hoveredDay?: number | null;
};

function dotColor(ev: CalendarEvent): string {
  if (ev.priority === 'high') return '#D86B63';
  if (ev.block_type === 'focus') return '#7AA6D6';
  if (ev.block_type === 'task') return '#D8A85A';
  if (ev.priority === 'low') return '#A8C7A0';
  return '#7FB59A';
}`;
if(!s.includes(old)) throw new Error('nf');
s=s.replace(old,neu);
s=s.replace(`    dayEvents.forEach((_ev, i) => {
      const dotX = cx - ((dayEvents.length - 1) * 14) / 2 + i * 14;
      ctx.fillStyle = '#7FB59A';
      ctx.beginPath();
      ctx.arc(dotX, y + 100, 7, 0, Math.PI * 2);
      ctx.fill();
    });`,
`    dayEvents.forEach((ev, i) => {
      const dotX = cx - ((dayEvents.length - 1) * 14) / 2 + i * 14;
      ctx.fillStyle = ev.completed ? '#CFC4BA' : dotColor(ev);
      ctx.beginPath();
      ctx.arc(dotX, y + 100, 7, 0, Math.PI * 2);
      ctx.fill();
    });`);
fs.writeFileSync('src/lib/calendarTexture.ts',s);
console.log('ok');
