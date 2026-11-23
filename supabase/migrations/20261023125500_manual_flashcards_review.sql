-- Manual flashcard sets and truthful review activity; additive to the Desk schema.

create table if not exists public.manual_flashcard_sets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120 and pg_catalog.btrim(title) <> ''),
  version bigint not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manual_flashcard_sets_id_user_unique unique (id, user_id),
  constraint manual_flashcard_sets_workspace_user_fkey foreign key (workspace_id, user_id)
    references public.study_workspaces(id, user_id) on delete cascade
);

create table if not exists public.manual_flashcards (
  id uuid primary key,
  set_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  position integer not null check (position >= 0),
  front text not null check (char_length(front) between 1 and 4000 and pg_catalog.btrim(front) <> ''),
  back text not null check (char_length(back) between 1 and 4000 and pg_catalog.btrim(back) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manual_flashcards_set_position_unique unique (set_id, position),
  constraint manual_flashcards_id_set_user_unique unique (id, set_id, user_id),
  constraint manual_flashcards_set_user_fkey foreign key (set_id, user_id)
    references public.manual_flashcard_sets(id, user_id) on delete cascade
);

create table if not exists public.flashcard_review_sessions (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint flashcard_review_sessions_id_set_user_unique unique (id, set_id, user_id),
  constraint flashcard_review_sessions_set_user_fkey foreign key (set_id, user_id)
    references public.manual_flashcard_sets(id, user_id) on delete cascade,
  constraint flashcard_review_sessions_completion_check check (completed_at is null or completed_at >= started_at)
);

create table if not exists public.flashcard_review_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  set_id uuid not null,
  card_id uuid,
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  front_snapshot text not null check (char_length(front_snapshot) <= 4000),
  back_snapshot text not null check (char_length(back_snapshot) <= 4000),
  created_at timestamptz not null default now(),
  constraint flashcard_review_events_session_key_unique unique (session_id, idempotency_key),
  constraint flashcard_review_events_session_user_fkey foreign key (session_id, set_id, user_id)
    references public.flashcard_review_sessions(id, set_id, user_id) on delete cascade,
  constraint flashcard_review_events_card_fkey foreign key (card_id)
    references public.manual_flashcards(id) on delete set null
);

create index if not exists idx_manual_flashcard_sets_user_updated
  on public.manual_flashcard_sets (user_id, updated_at desc);
create index if not exists idx_manual_flashcards_set_position
  on public.manual_flashcards (set_id, position);
create index if not exists idx_flashcard_review_sessions_set_started
  on public.flashcard_review_sessions (set_id, started_at desc);
create index if not exists idx_flashcard_review_sessions_user_started
  on public.flashcard_review_sessions (user_id, started_at desc);
create index if not exists idx_flashcard_review_events_session_created
  on public.flashcard_review_events (session_id, created_at);
create index if not exists idx_flashcard_review_events_card
  on public.flashcard_review_events (card_id);
create index if not exists idx_flashcard_review_events_user_created
  on public.flashcard_review_events (user_id, created_at desc);

alter table public.manual_flashcard_sets enable row level security;
alter table public.manual_flashcards enable row level security;
alter table public.flashcard_review_sessions enable row level security;
alter table public.flashcard_review_events enable row level security;

revoke all on table public.manual_flashcard_sets from public, anon, authenticated;
revoke all on table public.manual_flashcards from public, anon, authenticated;
revoke all on table public.flashcard_review_sessions from public, anon, authenticated;
revoke all on table public.flashcard_review_events from public, anon, authenticated;
grant select on table public.manual_flashcard_sets to authenticated;
grant select on table public.manual_flashcards to authenticated;
grant select on table public.flashcard_review_sessions to authenticated;
grant select on table public.flashcard_review_events to authenticated;

create policy "manual_flashcard_sets_select" on public.manual_flashcard_sets
for select to authenticated using ((select auth.uid()) = user_id);
create policy "manual_flashcards_select" on public.manual_flashcards
for select to authenticated using ((select auth.uid()) = user_id);

create policy "flashcard_review_sessions_select" on public.flashcard_review_sessions
for select to authenticated using ((select auth.uid()) = user_id);

create policy "flashcard_review_events_select" on public.flashcard_review_events
for select to authenticated using ((select auth.uid()) = user_id);

create or replace function private.create_manual_flashcard_set(p_title text, p_cards jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title text := pg_catalog.btrim(coalesce(p_title, ''));
  v_workspace public.study_workspaces%rowtype;
  v_set public.manual_flashcard_sets%rowtype;
  v_cards jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if v_title = '' or pg_catalog.char_length(v_title) > 120 then
    raise exception 'INVALID_FLASHCARD_TITLE' using errcode = '22023';
  end if;
  if p_cards is null or pg_catalog.jsonb_typeof(p_cards) <> 'array'
     or pg_catalog.jsonb_array_length(p_cards) < 1 or pg_catalog.jsonb_array_length(p_cards) > 500 then
    raise exception 'INVALID_FLASHCARD_CARDS' using errcode = '22023';
  end if;
  if exists (select 1 from pg_catalog.jsonb_array_elements(p_cards) e(value) where pg_catalog.jsonb_typeof(e.value) <> 'object')
     or exists (
       select 1 from pg_catalog.jsonb_to_recordset(p_cards) as c(id text, front text, back text)
       where c.id is null or c.id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          or nullif(pg_catalog.btrim(c.front), '') is null or pg_catalog.char_length(c.front) > 4000
          or nullif(pg_catalog.btrim(c.back), '') is null or pg_catalog.char_length(c.back) > 4000
     ) or (select count(distinct pg_catalog.lower(c.id)) from pg_catalog.jsonb_to_recordset(p_cards) as c(id text, front text, back text)) <> pg_catalog.jsonb_array_length(p_cards) then
    raise exception 'INVALID_FLASHCARD_CARDS' using errcode = '22023';
  end if;

  insert into public.study_workspaces (user_id, title, last_opened_tab)
  values (v_user_id, v_title, 'flashcards') returning * into v_workspace;
  insert into public.manual_flashcard_sets (workspace_id, user_id, title)
  values (v_workspace.id, v_user_id, v_title) returning * into v_set;
  insert into public.manual_flashcards (id, set_id, user_id, position, front, back)
  select (c.value ->> 'id')::uuid, v_set.id, v_user_id, (c.ordinality - 1)::integer, c.value ->> 'front', c.value ->> 'back'
  from pg_catalog.jsonb_array_elements(p_cards) with ordinality c(value, ordinality);

  select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) order by c.position) into v_cards
  from public.manual_flashcards c where c.set_id = v_set.id and c.user_id = v_user_id;
  return pg_catalog.jsonb_build_object('workspace', pg_catalog.to_jsonb(v_workspace), 'set', pg_catalog.to_jsonb(v_set), 'cards', v_cards);
end;
$$;

create or replace function private.save_manual_flashcard_set(
  p_set_id uuid, p_expected_version bigint, p_title text, p_cards jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title text := pg_catalog.btrim(coalesce(p_title, ''));
  v_set public.manual_flashcard_sets%rowtype;
  v_cards jsonb;
  v_rows integer;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if v_title = '' or pg_catalog.char_length(v_title) > 120 then
    raise exception 'INVALID_FLASHCARD_TITLE' using errcode = '22023';
  end if;
  if p_cards is null or pg_catalog.jsonb_typeof(p_cards) <> 'array'
     or pg_catalog.jsonb_array_length(p_cards) < 1 or pg_catalog.jsonb_array_length(p_cards) > 500 then
    raise exception 'INVALID_FLASHCARD_CARDS' using errcode = '22023';
  end if;
  if exists (select 1 from pg_catalog.jsonb_array_elements(p_cards) e(value) where pg_catalog.jsonb_typeof(e.value) <> 'object')
     or exists (
       select 1 from pg_catalog.jsonb_to_recordset(p_cards) as c(id text, front text, back text)
       where c.id is null or c.id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          or nullif(pg_catalog.btrim(c.front), '') is null or pg_catalog.char_length(c.front) > 4000
          or nullif(pg_catalog.btrim(c.back), '') is null or pg_catalog.char_length(c.back) > 4000
     ) or (select count(distinct pg_catalog.lower(c.id)) from pg_catalog.jsonb_to_recordset(p_cards) as c(id text, front text, back text)) <> pg_catalog.jsonb_array_length(p_cards) then
    raise exception 'INVALID_FLASHCARD_CARDS' using errcode = '22023';
  end if;

  select * into v_set from public.manual_flashcard_sets
  where id = p_set_id and user_id = v_user_id for update;
  if not found then raise exception 'FLASHCARD_SET_NOT_FOUND' using errcode = 'P0002'; end if;
  if p_expected_version is null or v_set.version <> p_expected_version then
    raise exception 'FLASHCARD_SET_VERSION_CONFLICT' using errcode = 'P0001';
  end if;

  delete from public.manual_flashcards c
  where c.set_id = p_set_id and c.user_id = v_user_id
    and not exists (
      select 1 from pg_catalog.jsonb_to_recordset(p_cards) as incoming(id text, front text, back text)
      where incoming.id::uuid = c.id
    );
  update public.manual_flashcards c set position = c.position + 1000000
  where c.set_id = p_set_id and c.user_id = v_user_id;
  insert into public.manual_flashcards as existing (id, set_id, user_id, position, front, back)
  select (incoming.value ->> 'id')::uuid, p_set_id, v_user_id, (incoming.ordinality - 1)::integer,
    incoming.value ->> 'front', incoming.value ->> 'back'
  from pg_catalog.jsonb_array_elements(p_cards) with ordinality incoming(value, ordinality)
  on conflict (id) do update set
    position = excluded.position, front = excluded.front, back = excluded.back, updated_at = now()
  where existing.set_id = excluded.set_id
    and existing.user_id = excluded.user_id;
  get diagnostics v_rows = row_count;
  if v_rows <> pg_catalog.jsonb_array_length(p_cards) then
    raise exception 'FLASHCARD_ID_CONFLICT' using errcode = '22023';
  end if;

  update public.manual_flashcard_sets set title = v_title, version = version + 1, updated_at = now()
  where id = p_set_id and user_id = v_user_id returning * into v_set;
  update public.study_workspaces set title = v_title, updated_at = now()
  where id = v_set.workspace_id and user_id = v_user_id;
  select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) order by c.position) into v_cards
  from public.manual_flashcards c where c.set_id = p_set_id and c.user_id = v_user_id;
  return pg_catalog.jsonb_build_object('set', pg_catalog.to_jsonb(v_set), 'cards', v_cards);
end;
$$;

create or replace function private.delete_manual_flashcard_set(p_set_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
  v_workspace_deleted boolean := false;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  delete from public.manual_flashcard_sets s
  where s.id = p_set_id and s.user_id = v_user_id returning s.workspace_id into v_workspace_id;
  if v_workspace_id is null then raise exception 'FLASHCARD_SET_NOT_FOUND' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.study_sources src where src.workspace_id = v_workspace_id and src.user_id = v_user_id) then
    delete from public.study_workspaces w where w.id = v_workspace_id and w.user_id = v_user_id;
    v_workspace_deleted := found;
  end if;
  return pg_catalog.jsonb_build_object('workspaceDeleted', v_workspace_deleted);
end;
$$;

create or replace function private.start_flashcard_review_session(p_set_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.flashcard_review_sessions%rowtype;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if not exists (select 1 from public.manual_flashcard_sets s where s.id = p_set_id and s.user_id = v_user_id) then
    raise exception 'FLASHCARD_SET_NOT_FOUND' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.manual_flashcards c where c.set_id = p_set_id and c.user_id = v_user_id) then
    raise exception 'FLASHCARD_SET_EMPTY' using errcode = '22023';
  end if;
  insert into public.flashcard_review_sessions (set_id, user_id)
  values (p_set_id, v_user_id) returning * into v_session;
  return pg_catalog.to_jsonb(v_session);
end;
$$;

create or replace function private.record_flashcard_review_event(
  p_session_id uuid, p_card_id uuid, p_rating text, p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.flashcard_review_sessions%rowtype;
  v_card public.manual_flashcards%rowtype;
  v_event public.flashcard_review_events%rowtype;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if p_rating is null or p_rating not in ('again', 'hard', 'good', 'easy') then
    raise exception 'INVALID_FLASHCARD_RATING' using errcode = '22023';
  end if;
  select * into v_session from public.flashcard_review_sessions s
  where s.id = p_session_id and s.user_id = v_user_id for update;
  if not found then raise exception 'FLASHCARD_SESSION_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_session.completed_at is not null then
    raise exception 'FLASHCARD_SESSION_COMPLETED' using errcode = 'P0001';
  end if;
  select * into v_card from public.manual_flashcards c
  where c.id = p_card_id and c.set_id = v_session.set_id and c.user_id = v_user_id;
  if not found then raise exception 'FLASHCARD_NOT_FOUND' using errcode = 'P0002'; end if;

  select * into v_event from public.flashcard_review_events e
  where e.session_id = p_session_id and e.idempotency_key = p_idempotency_key;
  if found then
    if v_event.card_id is distinct from p_card_id or v_event.rating is distinct from p_rating then
      raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode = 'P0001';
    end if;
    return pg_catalog.to_jsonb(v_event);
  end if;

  insert into public.flashcard_review_events (
    session_id, set_id, card_id, user_id, idempotency_key, rating, front_snapshot, back_snapshot
  ) values (
    p_session_id, v_session.set_id, v_card.id, v_user_id, p_idempotency_key, p_rating, v_card.front, v_card.back
  ) returning * into v_event;
  return pg_catalog.to_jsonb(v_event);
end;
$$;

create or replace function private.complete_flashcard_review_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.flashcard_review_sessions%rowtype;
  v_total bigint;
  v_reviewed bigint;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  select * into v_session from public.flashcard_review_sessions s
  where s.id = p_session_id and s.user_id = v_user_id for update;
  if not found then raise exception 'FLASHCARD_SESSION_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_session.completed_at is null then
    select count(*) into v_total from public.manual_flashcards c
    where c.set_id = v_session.set_id and c.user_id = v_user_id;
    select count(distinct e.card_id) into v_reviewed from public.flashcard_review_events e
    where e.session_id = p_session_id and e.user_id = v_user_id and e.card_id is not null;
    if v_total = 0 or v_reviewed < v_total then
      raise exception 'SESSION_INCOMPLETE' using errcode = 'P0001';
    end if;
    update public.flashcard_review_sessions set completed_at = now()
    where id = p_session_id and user_id = v_user_id returning * into v_session;
  end if;
  return pg_catalog.to_jsonb(v_session);
end;
$$;

create or replace function public.create_manual_flashcard_set(p_title text, p_cards jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.create_manual_flashcard_set($1, $2); $$;
create or replace function public.save_manual_flashcard_set(p_set_id uuid, p_expected_version bigint, p_title text, p_cards jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.save_manual_flashcard_set($1, $2, $3, $4); $$;
create or replace function public.delete_manual_flashcard_set(p_set_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.delete_manual_flashcard_set($1); $$;
create or replace function public.start_flashcard_review_session(p_set_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.start_flashcard_review_session($1); $$;
create or replace function public.record_flashcard_review_event(p_session_id uuid, p_card_id uuid, p_rating text, p_idempotency_key uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.record_flashcard_review_event($1, $2, $3, $4); $$;
create or replace function public.complete_flashcard_review_session(p_session_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.complete_flashcard_review_session($1); $$;

grant usage on schema private to authenticated;
revoke all on function private.create_manual_flashcard_set(text, jsonb) from public, anon;
revoke all on function private.save_manual_flashcard_set(uuid, bigint, text, jsonb) from public, anon;
revoke all on function private.delete_manual_flashcard_set(uuid) from public, anon;
revoke all on function private.start_flashcard_review_session(uuid) from public, anon;
revoke all on function private.record_flashcard_review_event(uuid, uuid, text, uuid) from public, anon;
revoke all on function private.complete_flashcard_review_session(uuid) from public, anon;
grant execute on function private.create_manual_flashcard_set(text, jsonb) to authenticated;
grant execute on function private.save_manual_flashcard_set(uuid, bigint, text, jsonb) to authenticated;
grant execute on function private.delete_manual_flashcard_set(uuid) to authenticated;
grant execute on function private.start_flashcard_review_session(uuid) to authenticated;
grant execute on function private.record_flashcard_review_event(uuid, uuid, text, uuid) to authenticated;
grant execute on function private.complete_flashcard_review_session(uuid) to authenticated;
revoke all on function public.create_manual_flashcard_set(text, jsonb) from public, anon;
revoke all on function public.save_manual_flashcard_set(uuid, bigint, text, jsonb) from public, anon;
revoke all on function public.delete_manual_flashcard_set(uuid) from public, anon;
revoke all on function public.start_flashcard_review_session(uuid) from public, anon;
revoke all on function public.record_flashcard_review_event(uuid, uuid, text, uuid) from public, anon;
revoke all on function public.complete_flashcard_review_session(uuid) from public, anon;
grant execute on function public.create_manual_flashcard_set(text, jsonb) to authenticated;
grant execute on function public.save_manual_flashcard_set(uuid, bigint, text, jsonb) to authenticated;
grant execute on function public.delete_manual_flashcard_set(uuid) to authenticated;
grant execute on function public.start_flashcard_review_session(uuid) to authenticated;
grant execute on function public.record_flashcard_review_event(uuid, uuid, text, uuid) to authenticated;
grant execute on function public.complete_flashcard_review_session(uuid) to authenticated;
