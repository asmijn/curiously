-- =====================================================================
-- Curiously: "Submit your work" setup
-- Run this ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Table ------------------------------------------------------------
create table if not exists public.work_submissions (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),

  name          text not null check (char_length(name)  between 1 and 120),
  email         text not null check (char_length(email) between 3 and 200),
  title         text not null check (char_length(title) between 1 and 200),
  category_name text check (char_length(category_name) <= 100),
  summary       text check (char_length(summary) <= 1000),
  body          text check (char_length(body) <= 40000),
  credit_as     text not null default 'name' check (credit_as in ('name', 'anonymous')),

  file_path     text,   -- path inside the private "work-submissions" bucket
  file_name     text,   -- original file name, for display

  status        text not null default 'new'
                check (status in ('new', 'reviewing', 'accepted', 'rejected', 'published')),
  admin_notes   text,
  article_slug  text,   -- set when you create a draft article from it

  constraint work_has_content check (
    coalesce(char_length(trim(body)), 0) > 0 or file_path is not null
  )
);

alter table public.work_submissions enable row level security;

drop policy if exists "Anyone can submit work" on public.work_submissions;
create policy "Anyone can submit work"
  on public.work_submissions for insert
  to anon, authenticated
  with check (status = 'new' and admin_notes is null and article_slug is null);

drop policy if exists "Admin can read work" on public.work_submissions;
create policy "Admin can read work"
  on public.work_submissions for select
  to authenticated using (true);

drop policy if exists "Admin can update work" on public.work_submissions;
create policy "Admin can update work"
  on public.work_submissions for update
  to authenticated using (true) with check (true);

drop policy if exists "Admin can delete work" on public.work_submissions;
create policy "Admin can delete work"
  on public.work_submissions for delete
  to authenticated using (true);

-- 2. Private storage bucket for PDFs (10 MB, PDF only) ----------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('work-submissions', 'work-submissions', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

drop policy if exists "Anyone can upload a submission PDF" on storage.objects;
create policy "Anyone can upload a submission PDF"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'work-submissions');

drop policy if exists "Admin can read submission PDFs" on storage.objects;
create policy "Admin can read submission PDFs"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'work-submissions');

drop policy if exists "Admin can delete submission PDFs" on storage.objects;
create policy "Admin can delete submission PDFs"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'work-submissions');
