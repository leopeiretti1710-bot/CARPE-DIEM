-- Preferencias de pisos, paredes, cortinas y marco de ventana.
-- Incremental e idempotente: se puede ejecutar varias veces sin borrar datos.
-- Si usás Supabase CLI contra un proyecto ya existente: supabase db push.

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

update public.rooms
set
  floor_style = coalesce(floor_style, 'tablones'),
  floor_color = coalesce(floor_color, 'miel'),
  wall_target = coalesce(wall_target, 'ambas'),
  wall_style = coalesce(wall_style, 'lisa'),
  wall_color = coalesce(wall_color, 'lavanda'),
  left_wall_style = coalesce(left_wall_style, 'lisa'),
  left_wall_color = coalesce(left_wall_color, 'lavanda'),
  back_wall_style = coalesce(back_wall_style, 'lisa'),
  back_wall_color = coalesce(back_wall_color, 'lavanda'),
  curtain_color = coalesce(curtain_color, 'orquidea'),
  window_frame = coalesce(window_frame, 'roble')
where
  floor_style is null
  or floor_color is null
  or wall_target is null
  or wall_style is null
  or wall_color is null
  or left_wall_style is null
  or left_wall_color is null
  or back_wall_style is null
  or back_wall_color is null
  or curtain_color is null
  or window_frame is null;
