-- Expansión idempotente: catálogo amplio + notas diarias + campos de planificación.
-- Se puede re-ejecutar sin romper datos.

alter table public.room_items add column if not exists type text;
alter table public.room_items add column if not exists parent_item_id uuid references public.room_items(id) on delete cascade;
alter table public.room_items add column if not exists surface_offset_x numeric;
alter table public.room_items add column if not exists surface_offset_z numeric;
alter table public.room_items add column if not exists color_variant text;
alter table public.room_items drop constraint if exists room_items_type_check;
alter table public.room_items add constraint room_items_type_check check (type is null or type in (
  'biblioteca','calendario','desk','deskCorner','chairDesk','chairRounded','chairModernCushion','chairModernFrameCushion',
  'bedSingle','bedDouble','bedBunk','loungeChair','loungeChairRelax','loungeDesignChair','loungeSofa','loungeSofaLong',
  'loungeSofaOttoman','loungeDesignSofa','benchCushion','sideTableDrawers','sideTable','cabinetBedDrawerTable',
  'cabinetTelevision','cabinetTelevisionDoors','tableCoffee','tableCoffeeSquare','tableCoffeeGlass','tableRound',
  'laptop','computerScreen','computerKeyboard','computerMouse','televisionModern','radio','speakerSmall',
  'lampRoundTable','lampSquareTable','plantSmall1','plantSmall2','plantSmall3','books','bear','cardboardBoxClosed',
  'lampWall','coatRack','cuadro','repisa','pizarra_corcho','reloj_pared',
  'rugRectangle','rugRounded','rugRound','rugSquare','pottedPlant','coatRackStanding','speaker','lampRoundFloor','lampSquareFloor',
  'bookcaseOpenLow','bookcaseClosedWide','bookcaseClosedDoors'
));

alter table public.calendar_events add column if not exists duration_minutes int;
alter table public.calendar_events add column if not exists priority text default 'normal';
alter table public.calendar_events add column if not exists block_type text default 'event';
alter table public.calendar_events drop constraint if exists calendar_events_priority_check;
alter table public.calendar_events add constraint calendar_events_priority_check check (priority in ('low','normal','high'));
alter table public.calendar_events drop constraint if exists calendar_events_block_type_check;
alter table public.calendar_events add constraint calendar_events_block_type_check check (block_type in ('event','task','focus'));

create table if not exists public.daily_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  note_date date not null,
  priorities jsonb not null default '[]'::jsonb,
  summary_note text not null default '',
  updated_at timestamptz not null default now(),
  constraint daily_notes_user_date_unique unique (user_id, note_date)
);

alter table public.daily_notes add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.daily_notes add column if not exists note_date date;
alter table public.daily_notes add column if not exists priorities jsonb not null default '[]'::jsonb;
alter table public.daily_notes add column if not exists summary_note text not null default '';
alter table public.daily_notes add column if not exists updated_at timestamptz not null default now();
create unique index if not exists daily_notes_user_date_idx on public.daily_notes (user_id, note_date);

alter table public.daily_notes enable row level security;
drop policy if exists "daily_notes_select_own" on public.daily_notes;
create policy "daily_notes_select_own" on public.daily_notes for select using (auth.uid() = user_id);
drop policy if exists "daily_notes_insert_own" on public.daily_notes;
create policy "daily_notes_insert_own" on public.daily_notes for insert with check (auth.uid() = user_id);
drop policy if exists "daily_notes_update_own" on public.daily_notes;
create policy "daily_notes_update_own" on public.daily_notes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "daily_notes_delete_own" on public.daily_notes;
create policy "daily_notes_delete_own" on public.daily_notes for delete using (auth.uid() = user_id);

drop trigger if exists set_daily_notes_updated_at on public.daily_notes;
create trigger set_daily_notes_updated_at before update on public.daily_notes for each row execute function public.set_updated_at();
