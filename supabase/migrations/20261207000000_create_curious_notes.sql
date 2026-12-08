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

alter table public.curious_notes enable row level security;

drop policy if exists "Public can read published curious notes" on public.curious_notes;
create policy "Public can read published curious notes"
  on public.curious_notes for select
  using (published = true);

drop policy if exists "Authenticated editors can manage curious notes" on public.curious_notes;
create policy "Authenticated editors can manage curious notes"
  on public.curious_notes for all
  to authenticated
  using (true)
  with check (true);
