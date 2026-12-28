-- Schema idempotente para Supabase (PostgreSQL)
-- Ejecutarlo en Supabase SQL Editor. Se puede volver a ejecutar sin borrar datos.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Perfiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Habitaciones
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  theme text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rooms add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.rooms add column if not exists name text;
alter table public.rooms add column if not exists theme text;
alter table public.rooms add column if not exists created_at timestamptz not null default now();
alter table public.rooms add column if not exists updated_at timestamptz not null default now();
alter table public.rooms add column if not exists floor_style text;
alter table public.rooms add column if not exists floor_color text;
alter table public.rooms add column if not exists wall_target text;
alter table public.rooms add column if not exists wall_style text;
alter table public.rooms add column if not exists wall_color text;
alter table public.rooms add column if not exists left_wall_style text;
alter table public.rooms add column if not exists left_wall_color text;
alter table public.rooms add column if not exists back_wall_style text;
alter table public.rooms add column if not exists back_wall_color text;
alter table public.rooms add column if not exists curtain_color text;
alter table public.rooms add column if not exists window_frame text;
alter table public.rooms add column if not exists bookshelf_style text;

alter table public.rooms enable row level security;

drop policy if exists "rooms_select_own" on public.rooms;
create policy "rooms_select_own" on public.rooms for select using (auth.uid() = user_id);
drop policy if exists "rooms_insert_own" on public.rooms;
create policy "rooms_insert_own" on public.rooms for insert with check (auth.uid() = user_id);
drop policy if exists "rooms_update_own" on public.rooms;
create policy "rooms_update_own" on public.rooms for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "rooms_delete_own" on public.rooms;
create policy "rooms_delete_own" on public.rooms for delete using (auth.uid() = user_id);

-- Ãtems de habitaciÃ³n
create table if not exists public.room_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  catalog_id text,
  x int,
  z int,
  rotation int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.room_items add column if not exists room_id uuid references public.rooms(id) on delete cascade;
alter table public.room_items add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.room_items add column if not exists catalog_id text;
alter table public.room_items add column if not exists type text;
alter table public.room_items add column if not exists x int;
alter table public.room_items add column if not exists z int;
alter table public.room_items add column if not exists rotation int;
alter table public.room_items add column if not exists color_variant text;
alter table public.room_items add column if not exists parent_item_id uuid references public.room_items(id) on delete cascade;
alter table public.room_items add column if not exists surface_offset_x numeric;
alter table public.room_items add column if not exists surface_offset_z numeric;
alter table public.room_items add column if not exists bookshelf_style text;
alter table public.room_items add column if not exists created_at timestamptz not null default now();
alter table public.room_items add column if not exists updated_at timestamptz not null default now();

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

alter table public.room_items enable row level security;

drop policy if exists "room_items_select_own" on public.room_items;
create policy "room_items_select_own" on public.room_items for select using (auth.uid() = user_id);
drop policy if exists "room_items_insert_own" on public.room_items;
create policy "room_items_insert_own" on public.room_items for insert with check (auth.uid() = user_id);
drop policy if exists "room_items_update_own" on public.room_items;
create policy "room_items_update_own" on public.room_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "room_items_delete_own" on public.room_items;
create policy "room_items_delete_own" on public.room_items for delete using (auth.uid() = user_id);

-- Libros
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null default 'Libro sin tÃ­tulo',
  author text not null default 'Autor desconocido',
  cover_path text,
  model_path text,
  notes text default '',
  spine_path text,
  back_cover_path text,
  edge_path text,
  top_path text,
  bottom_path text,
  page_count int,
  current_page int,
  display_mode text default 'spine' check (display_mode in ('spine', 'cover')),
  status text default 'por_leer' check (status in ('por_leer', 'leyendo', 'leido')),
  rating int check (rating between 1 and 5),
  shelf_position int default 0,
  width_cm numeric,
  height_cm numeric,
  thickness_cm numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.books add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.books add column if not exists title text not null default 'Libro sin tÃ­tulo';
alter table public.books add column if not exists author text not null default 'Autor desconocido';
alter table public.books add column if not exists cover_path text;
alter table public.books add column if not exists model_path text;
alter table public.books add column if not exists notes text default '';
alter table public.books add column if not exists spine_path text;
alter table public.books add column if not exists back_cover_path text;
alter table public.books add column if not exists edge_path text;
alter table public.books add column if not exists top_path text;
alter table public.books add column if not exists bottom_path text;
alter table public.books add column if not exists page_count int;
alter table public.books add column if not exists current_page int;
alter table public.books add column if not exists display_mode text default 'spine';
alter table public.books add column if not exists status text default 'por_leer';
alter table public.books add column if not exists rating int;
alter table public.books add column if not exists shelf_position int default 0;
alter table public.books add column if not exists shelf int;
alter table public.books add column if not exists shelf_x numeric;
alter table public.books add column if not exists tilt_deg numeric not null default 0;
alter table public.books add column if not exists slot_index int;
alter table public.books add column if not exists width_cm numeric;
alter table public.books add column if not exists height_cm numeric;
alter table public.books add column if not exists thickness_cm numeric;
alter table public.books add column if not exists created_at timestamptz not null default now();
alter table public.books add column if not exists updated_at timestamptz not null default now();

alter table public.books enable row level security;

drop policy if exists "books_select_own" on public.books;
create policy "books_select_own" on public.books for select using (auth.uid() = user_id);
drop policy if exists "books_insert_own" on public.books;
create policy "books_insert_own" on public.books for insert with check (auth.uid() = user_id);
drop policy if exists "books_update_own" on public.books;
create policy "books_update_own" on public.books for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "books_delete_own" on public.books;
create policy "books_delete_own" on public.books for delete using (auth.uid() = user_id);

-- Fragmentos favoritos
create table if not exists public.book_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  page_number int not null check (page_number > 0),
  page_end int check (page_end is null or page_end >= page_number),
  excerpt text not null,
  observation text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.book_highlights add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.book_highlights add column if not exists book_id uuid references public.books(id) on delete cascade;
alter table public.book_highlights add column if not exists page_number int;
alter table public.book_highlights add column if not exists page_end int;
alter table public.book_highlights add column if not exists excerpt text;
alter table public.book_highlights add column if not exists observation text not null default '';
alter table public.book_highlights add column if not exists created_at timestamptz not null default now();
alter table public.book_highlights add column if not exists updated_at timestamptz not null default now();

create index if not exists book_highlights_book_id_page_number_idx on public.book_highlights (book_id, page_number);
create index if not exists book_highlights_user_id_idx on public.book_highlights (user_id);

alter table public.book_highlights enable row level security;

drop policy if exists "book_highlights_select_own" on public.book_highlights;
create policy "book_highlights_select_own" on public.book_highlights for select using (auth.uid() = user_id);
drop policy if exists "book_highlights_insert_own" on public.book_highlights;
create policy "book_highlights_insert_own" on public.book_highlights for insert with check (auth.uid() = user_id);
drop policy if exists "book_highlights_update_own" on public.book_highlights;
create policy "book_highlights_update_own" on public.book_highlights for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "book_highlights_delete_own" on public.book_highlights;
create policy "book_highlights_delete_own" on public.book_highlights for delete using (auth.uid() = user_id);

-- Eventos de calendario
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  event_date date not null,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.calendar_events add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.calendar_events add column if not exists title text;
alter table public.calendar_events add column if not exists event_date date;
alter table public.calendar_events add column if not exists notes text default '';
alter table public.calendar_events add column if not exists duration_minutes int;
alter table public.calendar_events add column if not exists priority text default 'normal';
alter table public.calendar_events add column if not exists block_type text default 'event';
alter table public.calendar_events add column if not exists created_at timestamptz not null default now();
alter table public.calendar_events add column if not exists updated_at timestamptz not null default now();
alter table public.calendar_events drop constraint if exists calendar_events_priority_check;
alter table public.calendar_events add constraint calendar_events_priority_check check (priority in ('low','normal','high'));
alter table public.calendar_events drop constraint if exists calendar_events_block_type_check;
alter table public.calendar_events add constraint calendar_events_block_type_check check (block_type in ('event','task','focus'));

alter table public.calendar_events enable row level security;

drop policy if exists "calendar_events_select_own" on public.calendar_events;
create policy "calendar_events_select_own" on public.calendar_events for select using (auth.uid() = user_id);
drop policy if exists "calendar_events_insert_own" on public.calendar_events;
create policy "calendar_events_insert_own" on public.calendar_events for insert with check (auth.uid() = user_id);
drop policy if exists "calendar_events_update_own" on public.calendar_events;
create policy "calendar_events_update_own" on public.calendar_events for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "calendar_events_delete_own" on public.calendar_events;
create policy "calendar_events_delete_own" on public.calendar_events for delete using (auth.uid() = user_id);


-- Notas diarias / planner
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
-- Triggers updated_at
drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists set_rooms_updated_at on public.rooms;
create trigger set_rooms_updated_at before update on public.rooms for each row execute function public.set_updated_at();
drop trigger if exists set_room_items_updated_at on public.room_items;
create trigger set_room_items_updated_at before update on public.room_items for each row execute function public.set_updated_at();
drop trigger if exists set_books_updated_at on public.books;
create trigger set_books_updated_at before update on public.books for each row execute function public.set_updated_at();
drop trigger if exists set_book_highlights_updated_at on public.book_highlights;
create trigger set_book_highlights_updated_at before update on public.book_highlights for each row execute function public.set_updated_at();
drop trigger if exists set_calendar_events_updated_at on public.calendar_events;
create trigger set_calendar_events_updated_at before update on public.calendar_events for each row execute function public.set_updated_at();
drop trigger if exists set_daily_notes_updated_at on public.daily_notes;
create trigger set_daily_notes_updated_at before update on public.daily_notes for each row execute function public.set_updated_at();

-- Constraints idempotentes (por si las columnas ya existÃ­an de una versiÃ³n anterior)
alter table public.books drop constraint if exists books_display_mode_check;
alter table public.books add constraint books_display_mode_check
  check (display_mode in ('spine', 'cover'));
alter table public.books drop constraint if exists books_status_check;
alter table public.books add constraint books_status_check
  check (status in ('por_leer', 'leyendo', 'leido'));
alter table public.books drop constraint if exists books_rating_check;
alter table public.books add constraint books_rating_check
  check (rating between 1 and 5);
alter table public.book_highlights drop constraint if exists book_highlights_page_number_check;
alter table public.book_highlights add constraint book_highlights_page_number_check
  check (page_number > 0);
alter table public.book_highlights drop constraint if exists book_highlights_page_end_check;
alter table public.book_highlights add constraint book_highlights_page_end_check
  check (page_end is null or page_end >= page_number);

-- Bucket privado para assets de libros
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'book-assets',
  'book-assets',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary', 'model/gltf+json']
)
on conflict (id) do nothing;

-- PolÃ­ticas de Storage (ruta: {user_id}/books/{book_id}/{face}.webp)
drop policy if exists "book_assets_select_own" on storage.objects;
create policy "book_assets_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'book-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "book_assets_insert_own" on storage.objects;
create policy "book_assets_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'book-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "book_assets_update_own" on storage.objects;
create policy "book_assets_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'book-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'book-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "book_assets_delete_own" on storage.objects;
create policy "book_assets_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'book-assets' and (storage.foldername(name))[1] = auth.uid()::text);

