-- Campos para identificaci?n autom?tica de libros (idempotente).
alter table public.books add column if not exists isbn text;
alter table public.books add column if not exists share_community_faces boolean not null default false;
create index if not exists books_isbn_idx on public.books (isbn);
