const fs=require('fs');
let s=fs.readFileSync('src/data/library.ts','utf8');
const old=`export type CalendarEvent = {
  id: string;
  user_id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  notes: string;
  created_at?: string;
  updated_at?: string;
};`;
const neu=`export type CalendarPriority = 'low' | 'normal' | 'high';
export type CalendarBlockType = 'event' | 'task' | 'focus';

export type CalendarEvent = {
  id: string;
  user_id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  notes: string;
  event_time?: string | null; // HH:mm
  duration_minutes?: number | null;
  priority?: CalendarPriority;
  block_type?: CalendarBlockType;
  completed?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type DailyNote = {
  id: string;
  user_id: string;
  note_date: string; // YYYY-MM-DD
  priorities: string[];
  summary_note: string;
  updated_at?: string;
};`;
if(!s.includes(old)) throw new Error('nf');
fs.writeFileSync('src/data/library.ts', s.replace(old,neu));
console.log('ok');
