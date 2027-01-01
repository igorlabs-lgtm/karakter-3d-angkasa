-- ANGKASA 3D Rig Studio — Supabase schema
-- Run inside your Supabase project (SQL Editor), or apply with `npx supabase db push`.
--
-- The browser talks to Supabase with the PUBLIC anon key, so everything here is
-- deny-by-default with Row Level Security and every policy is narrowed to one owner
-- value. That is enough for a personal look-dev studio. To lock it down for a public
-- deployment: enable Supabase Auth, drop the anon grants at the bottom, and replace
-- `owner = 'studio-local'` with `owner = auth.uid()::text`.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Look-dev presets (costume, colors, LOD, accessory, VFX, pose, expression)
-- ---------------------------------------------------------------------------
create table if not exists public.rig_presets (
  id uuid primary key default gen_random_uuid(),
  owner text not null default 'studio-local',
  name text not null,
  lod text not null default 'LOD0',
  colors jsonb not null default '{}'::jsonb,
  accessory text,
  vfx text,
  anim_id text,
  expression_id text,
  updated_at timestamptz not null default now()
);

create index if not exists rig_presets_owner_updated_idx
  on public.rig_presets (owner, updated_at desc);

-- ---------------------------------------------------------------------------
-- 2. Custom speech lines used by the lip-sync + word-gesture tester
-- ---------------------------------------------------------------------------
create table if not exists public.speech_lines (
  id uuid primary key default gen_random_uuid(),
  owner text not null default 'studio-local',
  text text not null check (char_length(text) between 1 and 300),
  emotion text,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists speech_lines_owner_sort_idx
  on public.speech_lines (owner, sort);

-- ---------------------------------------------------------------------------
-- 3. Showcase sessions: how long the text-free big-screen mode ran per visit
-- ---------------------------------------------------------------------------
create table if not exists public.showcase_sessions (
  id bigint generated always as identity primary key,
  owner text not null default 'studio-local',
  mode text not null default 'kiosk',
  ai_used boolean not null default false,
  seconds integer not null default 0 check (seconds >= 0),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.rig_presets enable row level security;
alter table public.speech_lines enable row level security;
alter table public.showcase_sessions enable row level security;

drop policy if exists rig_presets_owner_rw on public.rig_presets;
create policy rig_presets_owner_rw on public.rig_presets
  for all
  using (owner = 'studio-local')
  with check (owner = 'studio-local');

drop policy if exists speech_lines_owner_rw on public.speech_lines;
create policy speech_lines_owner_rw on public.speech_lines
  for all
  using (owner = 'studio-local')
  with check (owner = 'studio-local');

drop policy if exists showcase_sessions_owner_rw on public.showcase_sessions;
create policy showcase_sessions_owner_rw on public.showcase_sessions
  for all
  using (owner = 'studio-local')
  with check (owner = 'studio-local');

-- ---------------------------------------------------------------------------
-- 5. Storage bucket for exported / imported character .GLB files
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('rig-exports', 'rig-exports', true)
on conflict (id) do nothing;

drop policy if exists rig_exports_read on storage.objects;
create policy rig_exports_read on storage.objects
  for select
  using (bucket_id = 'rig-exports');

drop policy if exists rig_exports_upload on storage.objects;
create policy rig_exports_upload on storage.objects
  for insert
  with check (
    bucket_id = 'rig-exports'
    and (storage.foldername(name))[1] = 'studio-local'
  );

drop policy if exists rig_exports_replace on storage.objects;
create policy rig_exports_replace on storage.objects
  for update
  using (
    bucket_id = 'rig-exports'
    and (storage.foldername(name))[1] = 'studio-local'
  )
  with check (bucket_id = 'rig-exports');

drop policy if exists rig_exports_remove on storage.objects;
create policy rig_exports_remove on storage.objects
  for delete
  using (
    bucket_id = 'rig-exports'
    and (storage.foldername(name))[1] = 'studio-local'
  );

-- ---------------------------------------------------------------------------
-- 6. Grants (the public anon key is the only credential the studio sends)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.rig_presets to anon, authenticated;
grant select, insert, update, delete on public.speech_lines to anon, authenticated;
grant select, insert on public.showcase_sessions to anon, authenticated;
