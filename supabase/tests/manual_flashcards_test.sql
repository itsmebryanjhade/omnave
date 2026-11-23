begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

create function pg_temp.try_update_flashcard_set()
returns bigint
language plpgsql
as $$
declare changed_rows bigint;
begin
  update public.manual_flashcard_sets set title = 'Unauthorized title' where title = 'Cell updated';
  get diagnostics changed_rows = row_count;
  return changed_rows;
end;
$$;

insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'flashcard-owner@example.test', '', now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'flashcard-other@example.test', '', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select lives_ok(
  $$ select public.create_manual_flashcard_set(
    'Cell',
    '[{"id":"33333333-3333-4333-8333-333333333333","front":"Q1","back":"A1"},{"id":"44444444-4444-4444-8444-444444444444","front":"Q2","back":"A2"}]'::jsonb
  ) $$,
  'an authenticated learner can atomically create a source-free flashcard workspace'
);

select is(
  (select w.last_opened_tab from public.study_workspaces w join public.manual_flashcard_sets s on s.workspace_id = w.id where s.title = 'Cell'),
  'flashcards'::text,
  'a new flashcard workspace opens on the flashcards tab'
);
select is(
  (select count(*) from public.study_sources src join public.manual_flashcard_sets s on s.workspace_id = src.workspace_id where s.title = 'Cell'),
  0::bigint,
  'a manual flashcard set does not require a source'
);
select is(
  (select array_agg(c.front order by c.position)::text from public.manual_flashcards c join public.manual_flashcard_sets s on s.id = c.set_id where s.title = 'Cell'),
  '{Q1,Q2}'::text,
  'saved cards retain their supplied order'
);

select lives_ok(
  $$ select public.start_flashcard_review_session((select id from public.manual_flashcard_sets where title = 'Cell')) $$,
  'an owned non-empty set can start a review session'
);

select is(
  (public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '33333333-3333-4333-8333-333333333333', 'good', '55555555-5555-4555-8555-555555555555'
  )->>'id'),
  (public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '33333333-3333-4333-8333-333333333333', 'good', '55555555-5555-4555-8555-555555555555'
  )->>'id'),
  'retrying a rating with the same idempotency key returns the original event'
);
select is(
  (select count(*) from public.flashcard_review_events),
  1::bigint,
  'a retried review event is not duplicated'
);
select throws_ok(
  $$ select public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '33333333-3333-4333-8333-333333333333', 'easy', '55555555-5555-4555-8555-555555555555'
  ) $$,
  'P0001', 'IDEMPOTENCY_KEY_REUSED',
  'reusing an idempotency key for a different rating is rejected'
);
select throws_ok(
  $$ select public.complete_flashcard_review_session((select id from public.flashcard_review_sessions order by started_at desc limit 1)) $$,
  'P0001', 'SESSION_INCOMPLETE',
  'a partial review cannot be reported as complete'
);
select lives_ok(
  $$ select public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '44444444-4444-4444-8444-444444444444', 'hard', '66666666-6666-4666-8666-666666666666'
  ) $$,
  'the learner can save a rating for the remaining card'
);
select isnt(
  (public.complete_flashcard_review_session((select id from public.flashcard_review_sessions order by started_at desc limit 1))->>'completed_at'),
  null::text,
  'a fully rated review persists its completion time'
);
select lives_ok(
  $$ select public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '44444444-4444-4444-8444-444444444444', 'hard', '66666666-6666-4666-8666-666666666666'
  ) $$,
  'retrying the final rating after session completion returns the saved event'
);
select throws_ok(
  $$ select public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '44444444-4444-4444-8444-444444444444', 'easy', '66666666-6666-4666-8666-666666666666'
  ) $$,
  'P0001', 'IDEMPOTENCY_KEY_REUSED',
  'a completed-session retry cannot change the saved rating'
);
select throws_ok(
  $$ select public.record_flashcard_review_event(
    (select id from public.flashcard_review_sessions order by started_at desc limit 1),
    '44444444-4444-4444-8444-444444444444', 'easy', '77777777-7777-4777-8777-777777777777'
  ) $$,
  'P0001', 'FLASHCARD_SESSION_COMPLETED',
  'a completed session cannot accept a new rating'
);

select is(
  (public.save_manual_flashcard_set(
    (select id from public.manual_flashcard_sets where title = 'Cell'), 1, 'Cell updated',
    '[{"id":"33333333-3333-4333-8333-333333333333","front":"Q1 edited","back":"A1"},{"id":"44444444-4444-4444-8444-444444444444","front":"Q2","back":"A2"}]'::jsonb
  )->'set'->>'version')::bigint,
  2::bigint,
  'an ordered set save increments its optimistic version'
);
select throws_ok(
  $$ select public.save_manual_flashcard_set(
    (select id from public.manual_flashcard_sets where title = 'Cell updated'), 1, 'Stale',
    '[{"id":"33333333-3333-4333-8333-333333333333","front":"Q1","back":"A1"}]'::jsonb
  ) $$,
  'P0001', 'FLASHCARD_SET_VERSION_CONFLICT',
  'a stale set save cannot overwrite newer cards'
);
select is(
  (select w.title from public.study_workspaces w join public.manual_flashcard_sets s on s.workspace_id = w.id where s.title = 'Cell updated'),
  'Cell updated'::text,
  'renaming a set keeps the Desk workspace title in sync'
);

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is(
  (select count(*) from public.manual_flashcard_sets),
  0::bigint,
  'another user cannot read the flashcard set'
);
select throws_ok(
  $$ select pg_temp.try_update_flashcard_set() $$,
  '42501', 'permission denied for table manual_flashcard_sets',
  'authenticated clients cannot bypass the guarded flashcard save function'
);
select throws_ok(
  $$ update public.flashcard_review_sessions set completed_at = now() $$,
  '42501', 'permission denied for table flashcard_review_sessions',
  'authenticated clients cannot forge review completion timestamps'
);
select throws_ok(
  $$ select public.start_flashcard_review_session('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  'P0002', 'FLASHCARD_SET_NOT_FOUND',
  'another user cannot start a session for an unowned set'
);

reset role;
select * from finish();
rollback;
