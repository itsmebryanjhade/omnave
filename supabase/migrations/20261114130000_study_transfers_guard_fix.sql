-- Fix for 20261114120000_study_transfers.sql, found by supabase/tests/study_transfers_test.sql.
-- `storage_path` is a stored generated column, and PostgreSQL computes those after BEFORE ROW triggers run, so
-- the path on the NEW row is empty inside the guard and completion could never find the uploaded file. The stored value
-- on the old row is always correct (the path never changes: id and user_id are immutable).
-- Only the guard function is replaced; no table, policy, bucket or data is touched.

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
    where o.bucket_id = 'study_transfers' and o.name = old.storage_path;
  if v_object_size is distinct from new.size_bytes then
    raise exception 'TRANSFER_OBJECT_MISSING' using errcode = 'P0001';
  end if;
  new.completed_at := now();
  return new;
end;
$$;
