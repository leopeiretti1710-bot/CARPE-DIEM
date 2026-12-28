-- Colocación libre de libros y estilos de biblioteca (idempotente).
alter table public.books add column if not exists shelf int;
alter table public.books add column if not exists shelf_x numeric;
alter table public.books add column if not exists tilt_deg numeric not null default 0;
alter table public.books add column if not exists slot_index int;

-- Compatibilidad hacia atrás: convierte shelf_position / slot_index a fila + x continuo.
update public.books
set shelf = least(3, greatest(0, floor(coalesce(shelf_position, 0) / 8)))
where shelf is null;

update public.books
set shelf_x = -0.78 + (mod(coalesce(shelf_position, 0), 8) + 0.5) * (1.56 / 8)
where shelf_x is null;

alter table public.rooms add column if not exists bookshelf_style text;
alter table public.room_items add column if not exists bookshelf_style text;
