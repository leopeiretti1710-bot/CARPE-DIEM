-- Caras compartidas por ISBN (opt-in). Idempotente.
create table if not exists public.community_book_faces (
  id uuid primary key default gen_random_uuid(),
  isbn text not null,
  face text not null check (face in ('cover', 'spine', 'back_cover', 'edge', 'top', 'bottom')),
  storage_path text not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.community_book_faces add column if not exists isbn text;
alter table public.community_book_faces add column if not exists face text;
alter table public.community_book_faces add column if not exists storage_path text;
alter table public.community_book_faces add column if not exists uploaded_by uuid references auth.users(id) on delete set null;
alter table public.community_book_faces add column if not exists created_at timestamptz not null default now();

create index if not exists community_book_faces_isbn_idx on public.community_book_faces (isbn);
create index if not exists community_book_faces_face_idx on public.community_book_faces (face);
create unique index if not exists community_book_faces_unique_idx on public.community_book_faces (isbn, face, storage_path);

alter table public.community_book_faces enable row level security;

drop policy if exists "community_book_faces_select_auth" on public.community_book_faces;
create policy "community_book_faces_select_auth"
  on public.community_book_faces for select
  using (auth.role() = 'authenticated');

drop policy if exists "community_book_faces_insert_own" on public.community_book_faces;
create policy "community_book_faces_insert_own"
  on public.community_book_faces for insert
  with check (auth.uid() = uploaded_by);

drop policy if exists "community_book_faces_update_own" on public.community_book_faces;
create policy "community_book_faces_update_own"
  on public.community_book_faces for update
  using (auth.uid() = uploaded_by)
  with check (auth.uid() = uploaded_by);

drop policy if exists "community_book_faces_delete_own" on public.community_book_faces;
create policy "community_book_faces_delete_own"
  on public.community_book_faces for delete
  using (auth.uid() = uploaded_by);
