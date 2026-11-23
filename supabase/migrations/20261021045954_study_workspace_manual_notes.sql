-- Omnave Desk: additive schema for manual notes and study workspaces.
-- Phase: Study Desk Foundation (Task 4A)
-- Governance: SECURITY INVOKER, fixed empty search path, strict authenticated RLS,
--             optimistic concurrency with SOURCE_VERSION_CONFLICT, and zero destructive DDL.

-- 1. Additive study_workspaces table
create table if not exists public.study_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled note',
  last_opened_tab text not null default 'note' check (last_opened_tab in ('note', 'summary', 'flashcards', 'quiz', 'tutor')),
  last_position jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_workspaces_id_user_unique unique (id, user_id)
);

-- 2. Additive study_sources table
create table if not exists public.study_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null default 'note' check (source_type in ('note', 'upload')),
  title text not null default 'Untitled note',
  markdown text not null default '',
  version bigint not null default 1 check (version >= 1),
  original_file_name text,
  original_file_path text,
  original_file_size bigint check (original_file_size is null or original_file_size >= 0),
  original_file_type text,
  file_metadata jsonb not null default '{}'::jsonb,
  conversion_status text default null check (conversion_status is null or conversion_status in ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_sources_workspace_user_fkey foreign key (workspace_id, user_id) references public.study_workspaces (id, user_id) on delete cascade
);

-- 3. Required performance and query indexes
create index if not exists idx_study_workspaces_user_updated
  on public.study_workspaces (user_id, updated_at desc);

create index if not exists idx_study_sources_user_updated
  on public.study_sources (user_id, updated_at desc);

create index if not exists idx_study_sources_workspace_updated
  on public.study_sources (workspace_id, updated_at desc);

-- 4. Automatic updated_at triggers
create trigger study_workspaces_set_updated_at
before update on public.study_workspaces
for each row execute function private.set_updated_at();

create trigger study_sources_set_updated_at
before update on public.study_sources
for each row execute function private.set_updated_at();

-- 5. Row-Level Security
alter table public.study_workspaces enable row level security;
alter table public.study_sources enable row level security;

revoke all on table public.study_workspaces from public, anon;
revoke all on table public.study_sources from public, anon;

grant select, insert, update, delete on table public.study_workspaces to authenticated;
grant select, insert, update, delete on table public.study_sources to authenticated;

-- Policies for study_workspaces: strict own-row access
create policy "study_workspaces_select" on public.study_workspaces
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "study_workspaces_insert" on public.study_workspaces
for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "study_workspaces_update" on public.study_workspaces
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "study_workspaces_delete" on public.study_workspaces
for delete to authenticated
using ((select auth.uid()) = user_id);

-- Policies for study_sources: strict own-row access with workspace ownership and note slice restriction
create policy "study_sources_select" on public.study_sources
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "study_sources_insert" on public.study_sources
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and source_type = 'note'
  and exists (
    select 1
    from public.study_workspaces
    where public.study_workspaces.id = workspace_id
      and public.study_workspaces.user_id = (select auth.uid())
  )
);

create policy "study_sources_update" on public.study_sources
for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and source_type = 'note'
  and exists (
    select 1
    from public.study_workspaces
    where public.study_workspaces.id = workspace_id
      and public.study_workspaces.user_id = (select auth.uid())
  )
);

create policy "study_sources_delete" on public.study_sources
for delete to authenticated
using ((select auth.uid()) = user_id);

-- 6. Safe transactional functions

-- Function: create_note_workspace
create or replace function public.create_note_workspace(
  p_title text,
  p_markdown text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_workspace public.study_workspaces%rowtype;
  v_source public.study_sources%rowtype;
  v_title text;
  v_markdown text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  v_title := coalesce(nullif(pg_catalog.btrim(p_title), ''), 'Untitled note');
  v_markdown := coalesce(p_markdown, '');

  insert into public.study_workspaces (
    user_id,
    title,
    last_opened_tab,
    last_position
  ) values (
    v_user_id,
    v_title,
    'note',
    '{}'::jsonb
  ) returning * into v_workspace;

  insert into public.study_sources (
    workspace_id,
    user_id,
    source_type,
    title,
    markdown,
    version
  ) values (
    v_workspace.id,
    v_user_id,
    'note',
    v_title,
    v_markdown,
    1
  ) returning * into v_source;

  return pg_catalog.jsonb_build_object(
    'workspace', pg_catalog.to_jsonb(v_workspace),
    'source', pg_catalog.to_jsonb(v_source)
  );
end;
$$;

revoke all on function public.create_note_workspace(text, text) from public;
revoke all on function public.create_note_workspace(text, text) from anon;
grant execute on function public.create_note_workspace(text, text) to authenticated;

-- Function: update_note_source
create or replace function public.update_note_source(
  p_source_id uuid,
  p_expected_version bigint,
  p_title text,
  p_markdown text
)
returns public.study_sources
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_existing public.study_sources%rowtype;
  v_updated public.study_sources%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_existing
  from public.study_sources
  where id = p_source_id and user_id = v_user_id;

  if not found then
    raise exception 'SOURCE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_existing.version <> p_expected_version then
    raise exception 'SOURCE_VERSION_CONFLICT' using errcode = 'P0001';
  end if;

  update public.study_sources
  set
    title = coalesce(p_title, v_existing.title),
    markdown = coalesce(p_markdown, v_existing.markdown),
    version = version + 1,
    updated_at = pg_catalog.now()
  where id = p_source_id
    and user_id = v_user_id
    and version = p_expected_version
  returning * into v_updated;

  if not found then
    raise exception 'SOURCE_VERSION_CONFLICT' using errcode = 'P0001';
  end if;

  update public.study_workspaces
  set updated_at = pg_catalog.now()
  where id = v_updated.workspace_id and user_id = v_user_id;

  return v_updated;
end;
$$;

revoke all on function public.update_note_source(uuid, bigint, text, text) from public;
revoke all on function public.update_note_source(uuid, bigint, text, text) from anon;
grant execute on function public.update_note_source(uuid, bigint, text, text) to authenticated;
