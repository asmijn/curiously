-- The Curious Note: editorial journal entries

create table if not exists public.curious_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  content text not null default '',
  note_type text not null default 'EDITORIAL NOTE',
  author text not null default 'CURIOUSLY EDITORIAL',
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists curious_notes_published_at_idx
  on public.curious_notes (published, published_at desc);

-- Only explicitly allowlisted accounts can manage notes.
create table if not exists public.curious_note_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.curious_notes enable row level security;
alter table public.curious_note_admins enable row level security;

drop policy if exists "Public can read published curious notes" on public.curious_notes;
create policy "Public can read published curious notes"
  on public.curious_notes
  for select
  to anon, authenticated
  using (published = true);

drop policy if exists "Curious Note admins can read all notes" on public.curious_notes;
create policy "Curious Note admins can read all notes"
  on public.curious_notes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.curious_note_admins
      where user_id = (select auth.uid())
    )
  );

drop policy if exists "Curious Note admins can insert notes" on public.curious_notes;
create policy "Curious Note admins can insert notes"
  on public.curious_notes
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.curious_note_admins
      where user_id = (select auth.uid())
    )
  );

drop policy if exists "Curious Note admins can update notes" on public.curious_notes;
create policy "Curious Note admins can update notes"
  on public.curious_notes
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.curious_note_admins
      where user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.curious_note_admins
      where user_id = (select auth.uid())
    )
  );

drop policy if exists "Curious Note admins can delete notes" on public.curious_notes;
create policy "Curious Note admins can delete notes"
  on public.curious_notes
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.curious_note_admins
      where user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can read their own Curious Note admin record" on public.curious_note_admins;
create policy "Users can read their own Curious Note admin record"
  on public.curious_note_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));
