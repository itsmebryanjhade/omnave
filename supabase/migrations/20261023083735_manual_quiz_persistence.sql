-- Persist manually authored Desk quizzes without changing legacy lesson quizzes.

create table if not exists public.manual_quizzes (
  id uuid primary key,
  workspace_id uuid not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120 and pg_catalog.btrim(title) <> ''),
  version bigint not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manual_quizzes_id_user_unique unique (id, user_id),
  constraint manual_quizzes_workspace_user_fkey foreign key (workspace_id, user_id)
    references public.study_workspaces(id, user_id) on delete cascade
);

create table if not exists public.manual_quiz_questions (
  id uuid primary key,
  quiz_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  position integer not null check (position >= 0),
  question_type text not null check (question_type in ('multiple-choice', 'true-false', 'short-answer')),
  prompt text not null check (char_length(prompt) between 1 and 4000 and pg_catalog.btrim(prompt) <> ''),
  options jsonb not null default '[]'::jsonb check (pg_catalog.jsonb_typeof(options) = 'array'),
  correct_answer text not null check (char_length(correct_answer) between 1 and 4000 and pg_catalog.btrim(correct_answer) <> ''),
  explanation text not null default '' check (char_length(explanation) <= 4000),
  difficulty text not null check (difficulty in ('easy', 'moderate', 'hard')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manual_quiz_questions_quiz_position_unique unique (quiz_id, position),
  constraint manual_quiz_questions_id_quiz_user_unique unique (id, quiz_id, user_id),
  constraint manual_quiz_questions_quiz_user_fkey foreign key (quiz_id, user_id)
    references public.manual_quizzes(id, user_id) on delete cascade,
  constraint manual_quiz_questions_true_false_shape check (
    question_type <> 'true-false' or (options = '["true", "false"]'::jsonb and correct_answer in ('true', 'false'))
  ),
  constraint manual_quiz_questions_short_answer_shape check (
    question_type <> 'short-answer' or options = '[]'::jsonb
  )
);

create index if not exists idx_manual_quizzes_user_updated
  on public.manual_quizzes (user_id, updated_at desc);
create index if not exists idx_manual_quiz_questions_quiz_position
  on public.manual_quiz_questions (quiz_id, position);

alter table public.manual_quizzes enable row level security;
alter table public.manual_quiz_questions enable row level security;

revoke all on table public.manual_quizzes from public, anon, authenticated;
revoke all on table public.manual_quiz_questions from public, anon, authenticated;
grant select on table public.manual_quizzes to authenticated;
grant select on table public.manual_quiz_questions to authenticated;

create policy "manual_quizzes_select" on public.manual_quizzes
for select to authenticated using ((select auth.uid()) = user_id);
create policy "manual_quiz_questions_select" on public.manual_quiz_questions
for select to authenticated using ((select auth.uid()) = user_id);

create or replace function private.validate_manual_quiz_input(p_title text, p_questions jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_title text := pg_catalog.btrim(coalesce(p_title, ''));
begin
  if v_title = '' or pg_catalog.char_length(v_title) > 120 then
    raise exception 'INVALID_MANUAL_QUIZ_TITLE' using errcode = '22023';
  end if;
  if p_questions is null or pg_catalog.jsonb_typeof(p_questions) <> 'array' then
    raise exception 'INVALID_MANUAL_QUIZ_QUESTIONS' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_questions) < 1 or pg_catalog.jsonb_array_length(p_questions) > 500 then
    raise exception 'INVALID_MANUAL_QUIZ_QUESTIONS' using errcode = '22023';
  end if;
  if exists (
    select 1 from pg_catalog.jsonb_array_elements(p_questions) e(value)
    where pg_catalog.jsonb_typeof(e.value) <> 'object'
  ) then
    raise exception 'INVALID_MANUAL_QUIZ_QUESTIONS' using errcode = '22023';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_questions) as q(
      id text, question_type text, prompt text, options jsonb, correct_answer text, explanation text, difficulty text
    )
    where q.id is null or q.id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or q.question_type is null or q.question_type not in ('multiple-choice', 'true-false', 'short-answer')
       or nullif(pg_catalog.btrim(q.prompt), '') is null or pg_catalog.char_length(q.prompt) > 4000
       or nullif(pg_catalog.btrim(q.correct_answer), '') is null or pg_catalog.char_length(q.correct_answer) > 4000
       or pg_catalog.char_length(coalesce(q.explanation, '')) > 4000
       or q.difficulty is null or q.difficulty not in ('easy', 'moderate', 'hard')
       or q.options is null or pg_catalog.jsonb_typeof(q.options) <> 'array'
  ) or (
    select pg_catalog.count(distinct pg_catalog.lower(q.id))
    from pg_catalog.jsonb_to_recordset(p_questions) as q(id text)
  ) <> pg_catalog.jsonb_array_length(p_questions) then
    raise exception 'INVALID_MANUAL_QUIZ_QUESTIONS' using errcode = '22023';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_questions) as q(
      question_type text, options jsonb, correct_answer text
    )
    where (q.question_type = 'multiple-choice' and (
        pg_catalog.jsonb_array_length(q.options) < 2
        or pg_catalog.jsonb_array_length(q.options) > 50
        or not (q.options @> pg_catalog.jsonb_build_array(pg_catalog.btrim(q.correct_answer)))
        or pg_catalog.jsonb_array_length(q.options) <> (
          select pg_catalog.count(distinct o.value)::integer
          from pg_catalog.jsonb_array_elements_text(q.options) o(value)
        )
        or exists (
          select 1 from pg_catalog.jsonb_array_elements(q.options) o(value)
          where pg_catalog.jsonb_typeof(o.value) <> 'string'
             or nullif(pg_catalog.btrim(o.value #>> '{}'), '') is null
             or pg_catalog.char_length(o.value #>> '{}') > 4000
        )
      ))
       or (q.question_type = 'true-false' and (
        q.options <> '["true", "false"]'::jsonb or q.correct_answer not in ('true', 'false')
      ))
       or (q.question_type = 'short-answer' and q.options <> '[]'::jsonb)
  ) then
    raise exception 'INVALID_MANUAL_QUIZ_QUESTIONS' using errcode = '22023';
  end if;
end;
$$;

create or replace function private.create_manual_quiz(
  p_quiz_id uuid, p_workspace_id uuid, p_title text, p_questions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title text := pg_catalog.btrim(coalesce(p_title, ''));
  v_workspace public.study_workspaces%rowtype;
  v_quiz public.manual_quizzes%rowtype;
  v_questions jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if p_quiz_id is null then raise exception 'INVALID_MANUAL_QUIZ_ID' using errcode = '22023'; end if;
  perform private.validate_manual_quiz_input(v_title, p_questions);

  if p_workspace_id is null then
    insert into public.study_workspaces (user_id, title, last_opened_tab)
    values (v_user_id, v_title, 'quiz') returning * into v_workspace;
  else
    select * into v_workspace from public.study_workspaces w
    where w.id = p_workspace_id and w.user_id = v_user_id for update;
    if not found then raise exception 'MANUAL_QUIZ_WORKSPACE_NOT_FOUND' using errcode = 'P0002'; end if;
    if exists (select 1 from public.manual_quizzes q where q.workspace_id = p_workspace_id and q.user_id = v_user_id) then
      raise exception 'MANUAL_QUIZ_ALREADY_EXISTS' using errcode = 'P0001';
    end if;
    update public.study_workspaces w set last_opened_tab = 'quiz', updated_at = now()
    where w.id = p_workspace_id and w.user_id = v_user_id returning * into v_workspace;
  end if;

  insert into public.manual_quizzes (id, workspace_id, user_id, title)
  values (p_quiz_id, v_workspace.id, v_user_id, v_title) returning * into v_quiz;
  insert into public.manual_quiz_questions (
    id, quiz_id, user_id, position, question_type, prompt, options, correct_answer, explanation, difficulty
  )
  select (q.value ->> 'id')::uuid, v_quiz.id, v_user_id, (q.ordinality - 1)::integer,
    q.value ->> 'question_type', pg_catalog.btrim(q.value ->> 'prompt'), q.value -> 'options',
    pg_catalog.btrim(q.value ->> 'correct_answer'), coalesce(q.value ->> 'explanation', ''), q.value ->> 'difficulty'
  from pg_catalog.jsonb_array_elements(p_questions) with ordinality q(value, ordinality);

  select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(q) order by q.position) into v_questions
  from public.manual_quiz_questions q where q.quiz_id = v_quiz.id and q.user_id = v_user_id;
  return pg_catalog.jsonb_build_object(
    'workspace', pg_catalog.to_jsonb(v_workspace), 'quiz', pg_catalog.to_jsonb(v_quiz), 'questions', v_questions
  );
end;
$$;

create or replace function private.save_manual_quiz(
  p_quiz_id uuid, p_expected_version bigint, p_title text, p_questions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title text := pg_catalog.btrim(coalesce(p_title, ''));
  v_quiz public.manual_quizzes%rowtype;
  v_questions jsonb;
  v_rows integer;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  perform private.validate_manual_quiz_input(v_title, p_questions);
  select * into v_quiz from public.manual_quizzes q
  where q.id = p_quiz_id and q.user_id = v_user_id for update;
  if not found then raise exception 'MANUAL_QUIZ_NOT_FOUND' using errcode = 'P0002'; end if;
  if p_expected_version is null or v_quiz.version <> p_expected_version then
    raise exception 'MANUAL_QUIZ_VERSION_CONFLICT' using errcode = 'P0001';
  end if;

  delete from public.manual_quiz_questions q
  where q.quiz_id = p_quiz_id and q.user_id = v_user_id
    and not exists (
      select 1 from pg_catalog.jsonb_to_recordset(p_questions) as incoming(id text)
      where incoming.id::uuid = q.id
    );
  update public.manual_quiz_questions q set position = q.position + 1000000
  where q.quiz_id = p_quiz_id and q.user_id = v_user_id;
  insert into public.manual_quiz_questions as existing (
    id, quiz_id, user_id, position, question_type, prompt, options, correct_answer, explanation, difficulty
  )
  select (q.value ->> 'id')::uuid, p_quiz_id, v_user_id, (q.ordinality - 1)::integer,
    q.value ->> 'question_type', pg_catalog.btrim(q.value ->> 'prompt'), q.value -> 'options',
    pg_catalog.btrim(q.value ->> 'correct_answer'), coalesce(q.value ->> 'explanation', ''), q.value ->> 'difficulty'
  from pg_catalog.jsonb_array_elements(p_questions) with ordinality q(value, ordinality)
  on conflict (id) do update set
    position = excluded.position, question_type = excluded.question_type, prompt = excluded.prompt,
    options = excluded.options, correct_answer = excluded.correct_answer, explanation = excluded.explanation,
    difficulty = excluded.difficulty, updated_at = now()
  where existing.quiz_id = excluded.quiz_id and existing.user_id = excluded.user_id;
  get diagnostics v_rows = row_count;
  if v_rows <> pg_catalog.jsonb_array_length(p_questions) then
    raise exception 'MANUAL_QUIZ_QUESTION_ID_CONFLICT' using errcode = '22023';
  end if;

  update public.manual_quizzes q set title = v_title, version = q.version + 1, updated_at = now()
  where q.id = p_quiz_id and q.user_id = v_user_id returning * into v_quiz;
  update public.study_workspaces w set title = v_title, updated_at = now()
  where w.id = v_quiz.workspace_id and w.user_id = v_user_id
    and not exists (select 1 from public.study_sources s where s.workspace_id = w.id and s.user_id = v_user_id);
  select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(q) order by q.position) into v_questions
  from public.manual_quiz_questions q where q.quiz_id = p_quiz_id and q.user_id = v_user_id;
  return pg_catalog.jsonb_build_object('quiz', pg_catalog.to_jsonb(v_quiz), 'questions', v_questions);
end;
$$;

create or replace function private.delete_manual_quiz(p_quiz_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  delete from public.manual_quizzes q
  where q.id = p_quiz_id and q.user_id = v_user_id;
  if not found then raise exception 'MANUAL_QUIZ_NOT_FOUND' using errcode = 'P0002'; end if;
  return pg_catalog.jsonb_build_object('workspaceDeleted', false);
end;
$$;

create or replace function public.create_manual_quiz(p_quiz_id uuid, p_workspace_id uuid, p_title text, p_questions jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.create_manual_quiz($1, $2, $3, $4); $$;
create or replace function public.save_manual_quiz(p_quiz_id uuid, p_expected_version bigint, p_title text, p_questions jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.save_manual_quiz($1, $2, $3, $4); $$;
create or replace function public.delete_manual_quiz(p_quiz_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.delete_manual_quiz($1); $$;

grant usage on schema private to authenticated;
revoke all on function private.validate_manual_quiz_input(text, jsonb) from public, anon, authenticated;
revoke all on function private.create_manual_quiz(uuid, uuid, text, jsonb) from public, anon;
revoke all on function private.save_manual_quiz(uuid, bigint, text, jsonb) from public, anon;
revoke all on function private.delete_manual_quiz(uuid) from public, anon;
grant execute on function private.create_manual_quiz(uuid, uuid, text, jsonb) to authenticated;
grant execute on function private.save_manual_quiz(uuid, bigint, text, jsonb) to authenticated;
grant execute on function private.delete_manual_quiz(uuid) to authenticated;
revoke all on function public.create_manual_quiz(uuid, uuid, text, jsonb) from public, anon;
revoke all on function public.save_manual_quiz(uuid, bigint, text, jsonb) from public, anon;
revoke all on function public.delete_manual_quiz(uuid) from public, anon;
grant execute on function public.create_manual_quiz(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.save_manual_quiz(uuid, bigint, text, jsonb) to authenticated;
grant execute on function public.delete_manual_quiz(uuid) to authenticated;
