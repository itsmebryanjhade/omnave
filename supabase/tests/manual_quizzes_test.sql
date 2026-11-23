begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('a1234567-89ab-4cde-8f01-23456789abcd', 'authenticated', 'authenticated', 'quiz-owner@example.test', '', now(), now()),
  ('b1234567-89ab-4cde-8f01-23456789abcd', 'authenticated', 'authenticated', 'quiz-other@example.test', '', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1234567-89ab-4cde-8f01-23456789abcd', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select lives_ok(
  $$ select public.create_manual_quiz(
    '33333333-3333-4333-8333-333333333333', null, 'Cell Quiz',
    '[
      {"id":"44444444-4444-4444-8444-444444444444","question_type":"multiple-choice","prompt":"Q1","options":["A","B"],"correct_answer":"A","explanation":"","difficulty":"easy"},
      {"id":"55555555-5555-4555-8555-555555555555","question_type":"true-false","prompt":"Q2","options":["true","false"],"correct_answer":"false","explanation":"","difficulty":"hard"}
    ]'::jsonb
  ) $$,
  'an authenticated learner can create a source-free manual quiz'
);
select is(
  (select w.last_opened_tab from public.study_workspaces w join public.manual_quizzes q on q.workspace_id = w.id where q.title = 'Cell Quiz'),
  'quiz'::text,
  'a standalone quiz workspace opens on the Quiz tab'
);
select is(
  (select count(*) from public.study_sources src join public.manual_quizzes q on q.workspace_id = src.workspace_id where q.title = 'Cell Quiz'),
  0::bigint,
  'a standalone manual quiz does not create a note source'
);
select is(
  (select array_agg(q.prompt order by q.position)::text from public.manual_quiz_questions q join public.manual_quizzes quiz on quiz.id = q.quiz_id where quiz.title = 'Cell Quiz'),
  '{Q1,Q2}'::text,
  'questions retain their authored order'
);
select is(
  (public.save_manual_quiz(
    (select id from public.manual_quizzes where title = 'Cell Quiz'), 1, 'Cell Quiz Revised',
    '[
      {"id":"55555555-5555-4555-8555-555555555555","question_type":"true-false","prompt":"Q2 revised","options":["true","false"],"correct_answer":"false","explanation":"","difficulty":"hard"},
      {"id":"44444444-4444-4444-8444-444444444444","question_type":"multiple-choice","prompt":"Q1 revised","options":["A","B"],"correct_answer":"B","explanation":"Explain","difficulty":"moderate"}
    ]'::jsonb
  )->'quiz'->>'version')::bigint,
  2::bigint,
  'saving increments the optimistic version'
);
select is(
  (select pg_catalog.array_to_string(pg_catalog.array_agg(q.prompt order by q.position), ',') from public.manual_quiz_questions q join public.manual_quizzes quiz on quiz.id = q.quiz_id where quiz.title = 'Cell Quiz Revised'),
  'Q2 revised,Q1 revised'::text,
  'saving can reorder and update questions atomically'
);
select throws_ok(
  $$ select public.save_manual_quiz(
    (select id from public.manual_quizzes where title = 'Cell Quiz Revised'), 1, 'Stale',
    '[{"id":"44444444-4444-4444-8444-444444444444","question_type":"multiple-choice","prompt":"Q1","options":["A","B"],"correct_answer":"A","explanation":"","difficulty":"easy"}]'::jsonb
  ) $$,
  'P0001', 'MANUAL_QUIZ_VERSION_CONFLICT',
  'a stale quiz save cannot overwrite newer content'
);
select throws_ok(
  $$ select public.save_manual_quiz(
    (select id from public.manual_quizzes where title = 'Cell Quiz Revised'), 2, 'Invalid',
    '[{"id":"66666666-6666-4666-8666-666666666666","question_type":"unknown","prompt":"Q","options":[],"correct_answer":"A","explanation":"","difficulty":"easy"}]'::jsonb
  ) $$,
  '22023', 'INVALID_MANUAL_QUIZ_QUESTIONS',
  'invalid question types are rejected by the database boundary'
);

create temp table quiz_test_note_workspace(result jsonb) on commit drop;
insert into pg_temp.quiz_test_note_workspace
select public.create_note_workspace('Existing note', '# Notes');
select lives_ok(
  format(
    $query$ select public.create_manual_quiz(
      '77777777-7777-4777-8777-777777777777', %L::uuid, 'Quiz for note',
      '[{"id":"88888888-8888-4888-8888-888888888888","question_type":"short-answer","prompt":"Name the molecule","options":[],"correct_answer":"ATP","explanation":"","difficulty":"moderate"}]'::jsonb
    ) $query$,
    (select result->'workspace'->>'id' from pg_temp.quiz_test_note_workspace)
  ),
  'a manual quiz can attach to an owned note workspace'
);
select is(
  (select w.title from public.study_workspaces w where w.id = (select result->'workspace'->>'id' from pg_temp.quiz_test_note_workspace)::uuid),
  'Existing note'::text,
  'adding a quiz does not replace the note workspace title'
);
select is(
  (select count(*) from public.manual_quizzes where workspace_id = (select result->'workspace'->>'id' from pg_temp.quiz_test_note_workspace)::uuid),
  1::bigint,
  'the note workspace has one saved quiz'
);

select set_config('request.jwt.claim.sub', 'b1234567-89ab-4cde-8f01-23456789abcd', true);
select is((select count(*) from public.manual_quizzes), 0::bigint, 'another user cannot read the quiz');
select throws_ok(
  $$ select public.save_manual_quiz(
    '33333333-3333-4333-8333-333333333333', 2, 'Unauthorized',
    '[{"id":"44444444-4444-4444-8444-444444444444","question_type":"multiple-choice","prompt":"Q","options":["A","B"],"correct_answer":"A","explanation":"","difficulty":"easy"}]'::jsonb
  ) $$,
  'P0002', 'MANUAL_QUIZ_NOT_FOUND',
  'another user cannot modify the quiz'
);
select throws_ok(
  $$ update public.manual_quizzes set title = 'Unauthorized title' $$,
  '42501', 'permission denied for table manual_quizzes',
  'authenticated users cannot bypass the guarded quiz save function'
);
select throws_ok(
  $$ select public.delete_manual_quiz('33333333-3333-4333-8333-333333333333') $$,
  'P0002', 'MANUAL_QUIZ_NOT_FOUND',
  'another user cannot delete the quiz'
);

reset role;
select * from finish();
rollback;
