-- O5-B: private, short-lived transfer of one exported study package through the learner's own account.
-- Additive only. Nothing here reads, copies or syncs the learner's Library; a row describes one file the learner chose to send.
-- Decisions (approved 2026-11-14): private bucket, 7-day retention, 50 MiB per file, at most 5 active transfers
-- and 150 MiB per account. The file is not encrypted by Omnave; the learner is told so before sending.

create table if not exists public.study_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (
    char_length(file_name) between 8 and 255
    and lower(file_name) like '%.omnave'
    and file_name !~ '[/\\]'
  ),
  size_bytes bigint not null check (size_bytes between 1 and 52428800),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  package_schema_version integer not null check (package_schema_version >= 1),
  workspace_count integer not null check (workspace_count between 1 and 100),
  record_count integer not null check (record_count between 0 and 5000),
  original_count integer not null check (original_count between 0 and 200),
  includes_history boolean not null,
  status text not null default 'pending' check (status in ('pending', 'ready')),
  storage_path text generated always as (user_id::text || '/' || id::text || '.omnave') stored,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  completed_at timestamptz
);

create index if not exists idx_study_transfers_user_created
  on public.study_transfers (user_id, created_at desc);

alter table public.study_transfers enable row level security;
revoke all on table public.study_transfers from anon;

create policy study_transfers_select_own on public.study_transfers
for select to authenticated
using ((select auth.uid()) = user_id);

create policy study_transfers_insert_own on public.study_transfers
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and status = 'pending'
  and completed_at is null
  and expires_at > now()
  and expires_at <= now() + interval '7 days 5 minutes'
);

-- A transfer can only move from pending to ready; the guard below enforces that nothing else changes.
create policy study_transfers_update_own on public.study_transfers
for update to authenticated
using ((select auth.uid()) = user_id and status = 'pending')
with check ((select auth.uid()) = user_id and status = 'ready');

create policy study_transfers_delete_own on public.study_transfers
for delete to authenticated
using ((select auth.uid()) = user_id);

-- Quota, immutability and completion rules live in the database so no client can skip them.
create or replace function public.study_transfers_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_bytes bigint;
  v_object_size bigint;
begin
  if tg_op = 'INSERT' then
    select count(*), coalesce(sum(t.size_bytes), 0)
      into v_count, v_bytes
      from public.study_transfers t
      where t.user_id = new.user_id and t.expires_at > now();
    if v_count >= 5 then
      raise exception 'TRANSFER_QUOTA_COUNT' using errcode = 'P0001';
    end if;
    if v_bytes + new.size_bytes > 157286400 then
      raise exception 'TRANSFER_QUOTA_BYTES' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
    or new.user_id is distinct from old.user_id
    or new.file_name is distinct from old.file_name
    or new.size_bytes is distinct from old.size_bytes
    or new.sha256 is distinct from old.sha256
    or new.package_schema_version is distinct from old.package_schema_version
    or new.workspace_count is distinct from old.workspace_count
    or new.record_count is distinct from old.record_count
    or new.original_count is distinct from old.original_count
    or new.includes_history is distinct from old.includes_history
    or new.created_at is distinct from old.created_at
    or new.expires_at is distinct from old.expires_at then
    raise exception 'TRANSFER_IMMUTABLE' using errcode = 'P0001';
  end if;
  if not (old.status = 'pending' and new.status = 'ready') then
    raise exception 'TRANSFER_STATUS' using errcode = 'P0001';
  end if;
  if old.expires_at <= now() then
    raise exception 'TRANSFER_EXPIRED' using errcode = 'P0001';
  end if;

  -- The file must really be in storage, at the size that was declared.
  select (o.metadata->>'size')::bigint
    into v_object_size
    from storage.objects o
    where o.bucket_id = 'study_transfers' and o.name = new.storage_path;
  if v_object_size is distinct from new.size_bytes then
    raise exception 'TRANSFER_OBJECT_MISSING' using errcode = 'P0001';
  end if;
  new.completed_at := now();
  return new;
end;
$$;

create trigger study_transfers_guard
before insert or update on public.study_transfers
for each row execute function public.study_transfers_guard();

-- Private bucket: never public, capped at 50 MiB, one folder per account.
insert into storage.buckets (id, name, public, file_size_limit)
values ('study_transfers', 'study_transfers', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = least(coalesce(storage.buckets.file_size_limit, 52428800), 52428800);

create policy study_transfers_object_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'study_transfers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- A pending row must exist first, for exactly this path. No update policy is added, so an uploaded file cannot be replaced.
create policy study_transfers_object_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'study_transfers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and lower(storage.extension(name)) = 'omnave'
  and exists (
    select 1
    from public.study_transfers t
    where t.user_id = (select auth.uid())
      and t.storage_path = name
      and t.status = 'pending'
      and t.expires_at > now()
  )
);

create policy study_transfers_object_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'study_transfers'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
