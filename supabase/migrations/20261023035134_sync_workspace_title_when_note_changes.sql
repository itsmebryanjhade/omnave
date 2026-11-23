-- Keep the workspace card title aligned with its editable note title.
update public.study_workspaces w
set title = s.title, updated_at = pg_catalog.now()
from public.study_sources s
where s.workspace_id = w.id
  and s.user_id = w.user_id
  and s.source_type = 'note'
  and w.title is distinct from s.title
  and (select count(*) from public.study_sources all_sources
       where all_sources.workspace_id = w.id and all_sources.user_id = w.user_id) = 1;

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
  set title = v_updated.title, updated_at = pg_catalog.now()
  where id = v_updated.workspace_id and user_id = v_user_id;

  return v_updated;
end;
$$;

revoke all on function public.update_note_source(uuid, bigint, text, text) from public;
revoke all on function public.update_note_source(uuid, bigint, text, text) from anon;
grant execute on function public.update_note_source(uuid, bigint, text, text) to authenticated;
