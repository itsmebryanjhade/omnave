-- AnyDoc Slice 3: secure, idempotent source creation and immutable private originals.
-- This is additive; existing note policies and the legacy PDF policy remain unchanged.

alter table public.study_sources
  add column if not exists upload_idempotency_key uuid;

create unique index if not exists idx_study_sources_user_upload_idempotency
  on public.study_sources (user_id, upload_idempotency_key)
  where upload_idempotency_key is not null;

create policy study_sources_upload_insert on public.study_sources
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and source_type = 'upload'
  and upload_idempotency_key is not null
  and original_file_name is not null
  and pg_catalog.char_length(pg_catalog.btrim(original_file_name)) between 1 and 255
  and original_file_path = user_id::text || '/' || upload_idempotency_key::text || '/source.' || pg_catalog.lower(storage.extension(original_file_name))
  and original_file_size between 1 and 52428800
  and original_file_type is not null
  and pg_catalog.char_length(pg_catalog.btrim(original_file_type)) between 1 and 255
  and markdown = ''
  and version = 1
  and conversion_status = 'pending'
  and pg_catalog.lower(storage.extension(original_file_name)) in (
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md'
  )
  and exists (
    select 1
    from public.study_workspaces
    where public.study_workspaces.id = public.study_sources.workspace_id
      and public.study_workspaces.user_id = (select auth.uid())
  )
);

-- Keep any stricter hosted bucket cap, but guarantee a 50 MiB ceiling.
update storage.buckets
set
  public = false,
  file_size_limit = least(coalesce(file_size_limit, 52428800), 52428800)
where id = 'study_materials';

-- A source row must exist before its original can be uploaded. No UPDATE policy is added,
-- so the client cannot replace an original with Storage upsert.
create policy study_materials_insert_supported_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'study_materials'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and pg_catalog.lower(storage.extension(name)) in (
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md'
  )
  and exists (
    select 1
    from public.study_sources
    where public.study_sources.user_id = (select auth.uid())
      and public.study_sources.source_type = 'upload'
      and public.study_sources.original_file_path = name
  )
);

create or replace function public.create_upload_workspace(
  p_idempotency_key uuid,
  p_file_name text,
  p_file_size bigint,
  p_file_type text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_file_name text;
  v_file_type text;
  v_extension text;
  v_file_path text;
  v_workspace public.study_workspaces%rowtype;
  v_source public.study_sources%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  if p_idempotency_key is null then
    raise exception 'UPLOAD_IDEMPOTENCY_KEY_REQUIRED' using errcode = 'P0001';
  end if;

  v_file_name := pg_catalog.btrim(coalesce(p_file_name, ''));
  if pg_catalog.char_length(v_file_name) not between 1 and 255 then
    raise exception 'UPLOAD_FILE_NAME_INVALID' using errcode = 'P0001';
  end if;

  v_extension := pg_catalog.lower(storage.extension(v_file_name));
  if v_extension is null or v_extension not in (
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md'
  ) then
    raise exception 'UPLOAD_FILE_TYPE_NOT_SUPPORTED' using errcode = 'P0001';
  end if;

  if p_file_size is null or p_file_size < 1 or p_file_size > 52428800 then
    raise exception 'UPLOAD_FILE_SIZE_NOT_SUPPORTED' using errcode = 'P0001';
  end if;

  v_file_type := coalesce(
    nullif(pg_catalog.btrim(p_file_type), ''),
    'application/octet-stream'
  );
  if pg_catalog.char_length(v_file_type) > 255 then
    raise exception 'UPLOAD_FILE_TYPE_INVALID' using errcode = 'P0001';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_idempotency_key::text, 0)
  );

  select * into v_source
  from public.study_sources
  where user_id = v_user_id
    and upload_idempotency_key = p_idempotency_key;

  if found then
    if v_source.original_file_name <> v_file_name
      or v_source.original_file_size <> p_file_size
      or v_source.original_file_type <> v_file_type then
      raise exception 'UPLOAD_IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;

    select * into v_workspace
    from public.study_workspaces
    where id = v_source.workspace_id and user_id = v_user_id;

    return pg_catalog.jsonb_build_object(
      'workspace', pg_catalog.to_jsonb(v_workspace),
      'source', pg_catalog.to_jsonb(v_source)
    );
  end if;

  v_file_path := v_user_id::text || '/' || p_idempotency_key::text || '/source.' || v_extension;

  insert into public.study_workspaces (user_id, title, last_opened_tab, last_position)
  values (v_user_id, v_file_name, 'note', '{}'::jsonb)
  returning * into v_workspace;

  insert into public.study_sources (
    workspace_id,
    user_id,
    source_type,
    title,
    markdown,
    version,
    original_file_name,
    original_file_path,
    original_file_size,
    original_file_type,
    conversion_status,
    upload_idempotency_key
  ) values (
    v_workspace.id,
    v_user_id,
    'upload',
    v_file_name,
    '',
    1,
    v_file_name,
    v_file_path,
    p_file_size,
    v_file_type,
    'pending',
    p_idempotency_key
  ) returning * into v_source;

  return pg_catalog.jsonb_build_object(
    'workspace', pg_catalog.to_jsonb(v_workspace),
    'source', pg_catalog.to_jsonb(v_source)
  );
end;
$$;

revoke all on function public.create_upload_workspace(uuid, text, bigint, text) from public;
revoke all on function public.create_upload_workspace(uuid, text, bigint, text) from anon;
grant execute on function public.create_upload_workspace(uuid, text, bigint, text) to authenticated;
