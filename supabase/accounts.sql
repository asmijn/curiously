-- =====================================================================
-- Curiously: accounts, members area, saved library, reading progress
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- BEFORE running: replace YOUR_ADMIN_EMAIL_HERE (marked "EDIT THIS")
-- with the email you use to log in at /admin/login.
-- Safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. ADMIN ROLE -------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;   -- no policies: not readable via the API

create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()); $$;
grant execute on function public.is_admin() to anon, authenticated;

insert into public.admins (user_id)
select id from auth.users
where lower(email) = lower('YOUR_ADMIN_EMAIL_HERE')   -- EDIT THIS
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admins) then
    raise exception 'No admin was created. Replace YOUR_ADMIN_EMAIL_HERE with the email you log in with at /admin/login, then run again.';
  end if;
end $$;

-- 2. PROFILES ---------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  display_name  text,
  subscribed    boolean not null default false,
  subscribed_at timestamptz,
  created_at    timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id or public.is_admin());

drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.profiles_before_update()
returns trigger language plpgsql as $$
begin
  new.email := old.email;
  if new.subscribed and not old.subscribed then new.subscribed_at := now();
  elsif not new.subscribed then new.subscribed_at := null; end if;
  return new;
end $$;
drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update before update on public.profiles
  for each row execute function public.profiles_before_update();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare wants boolean := coalesce((new.raw_user_meta_data->>'subscribe')::boolean, false);
begin
  insert into public.profiles (id, email, display_name, subscribed, subscribed_at)
  values (new.id, new.email,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
    wants, case when wants then now() end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email, display_name)
select id, email, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- 3. MEMBERS-ONLY POSTS ------------------------------------------------
create table if not exists public.member_posts (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  title        text not null check (char_length(title) between 1 and 200),
  kind         text not null default 'update' check (kind in ('update', 'newsletter', 'message')),
  body         text not null check (char_length(body) <= 40000),
  published    boolean not null default false,
  published_at timestamptz,
  emailed_at   timestamptz,
  email_count  integer
);
alter table public.member_posts enable row level security;

drop policy if exists "Subscribers read published posts" on public.member_posts;
create policy "Subscribers read published posts" on public.member_posts
  for select to authenticated
  using (public.is_admin() or (published and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.subscribed)));

drop policy if exists "Admin writes posts" on public.member_posts;
create policy "Admin writes posts" on public.member_posts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4. SAVED STORIES + READING PROGRESS -----------------------------------
do $$
declare t text;
begin
  select format_type(atttypid, atttypmod) into t
  from pg_attribute where attrelid = 'public.articles'::regclass and attname = 'id';

  execute format($f$
    create table if not exists public.user_bookmarks (
      user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      article_id %s not null references public.articles(id) on delete cascade,
      created_at timestamptz not null default now(),
      primary key (user_id, article_id))$f$, t);

  execute format($f$
    create table if not exists public.reading_progress (
      user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      article_id %s not null references public.articles(id) on delete cascade,
      progress numeric(5,2) not null default 0,
      completed boolean not null default false,
      updated_at timestamptz not null default now(),
      primary key (user_id, article_id))$f$, t);
end $$;

alter table public.user_bookmarks   enable row level security;
alter table public.reading_progress enable row level security;

drop policy if exists "Own bookmarks" on public.user_bookmarks;
create policy "Own bookmarks" on public.user_bookmarks
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Own progress" on public.reading_progress;
create policy "Own progress" on public.reading_progress
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. TIGHTEN "SUBMIT YOUR WORK" RULES: only real admins ------------------
do $$
begin
  if to_regclass('public.work_submissions') is not null then
    drop policy if exists "Admin can read work"   on public.work_submissions;
    drop policy if exists "Admin can update work" on public.work_submissions;
    drop policy if exists "Admin can delete work" on public.work_submissions;
    create policy "Admin can read work"   on public.work_submissions for select to authenticated using (public.is_admin());
    create policy "Admin can update work" on public.work_submissions for update to authenticated using (public.is_admin()) with check (public.is_admin());
    create policy "Admin can delete work" on public.work_submissions for delete to authenticated using (public.is_admin());
  end if;
end $$;

drop policy if exists "Admin can read submission PDFs"   on storage.objects;
drop policy if exists "Admin can delete submission PDFs" on storage.objects;
create policy "Admin can read submission PDFs"   on storage.objects for select to authenticated using (bucket_id = 'work-submissions' and public.is_admin());
create policy "Admin can delete submission PDFs" on storage.objects for delete to authenticated using (bucket_id = 'work-submissions' and public.is_admin());

-- =====================================================================
-- 6. AUDIT (run SEPARATELY, after the above succeeds).
-- Your OTHER tables (articles, categories, subscribers, submissions,
-- article_comments, ...) may allow "any logged-in user" to write or read
-- private data. Once readers can sign up, that includes readers.
--
--   select tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies
--   where schemaname in ('public','storage')
--     and roles && array['authenticated','public']::name[]
--   order by tablename, cmd;
--
-- Any rule on those tables that allows INSERT/UPDATE/DELETE/ALL (or reads
-- emails/submissions) for "authenticated" should use public.is_admin().
-- =====================================================================
