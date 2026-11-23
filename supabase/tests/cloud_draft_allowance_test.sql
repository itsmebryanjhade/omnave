-- Run this AFTER 20261114140000_cloud_draft_allowance.sql has been applied and committed on its own.
-- Everything it creates is rolled back. In the Supabase SQL editor it ends with a red "ERROR: REPORT" message that
-- lists every check; that is the expected way for it to end (raising the report also discards the test data).
begin;

create extension if not exists pgtap with schema extensions;
create table public.test_out (line text);
insert into public.test_out (line) select plan(13);

insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'draft-allowance@example.test', '', now(), now());

insert into public.test_out (line) select ok(
  exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'usage_resource' and e.enumlabel = 'draft'),
  'the draft usage resource exists'
);

insert into public.test_out (line) select is(
  (select string_agg(plan_type || '=' || draft_limit, ',' order by plan_type) from public.plan_entitlements),
  'free=10,pro=200',
  'the draft allowance is 10 a month on free and 200 on pro'
);

insert into public.test_out (line) select lives_ok(
  $$select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'draft', 10, 'draft-key-0001')$$,
  'a free account can reserve its whole monthly draft allowance'
);

insert into public.test_out (line) select throws_ok(
  $$select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'draft', 1, 'draft-key-0002')$$,
  'P0001',
  'USAGE_LIMIT_EXCEEDED:draft:10:10',
  'the eleventh draft credit is refused by the draft limit, not the chat limit'
);

insert into public.test_out (line) select lives_ok(
  $$select private.settle_usage('33333333-3333-4333-8333-333333333333', 'draft', 'draft-key-0001', 'REFUNDED')$$,
  'a refund releases the reserved credits'
);

insert into public.test_out (line) select lives_ok(
  $$select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'draft', 1, 'draft-key-0002')$$,
  'after the refund a new credit can be reserved'
);

insert into public.test_out (line) select is(
  (select count(*) from (select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'draft', 1, 'draft-key-0002')) repeated),
  1::bigint,
  'reserving the same key again is idempotent and returns the same reservation'
);

insert into public.test_out (line) select is(
  (select count(*) from public.usage_ledger where user_id = '33333333-3333-4333-8333-333333333333' and resource = 'draft' and mutation_key = 'draft-key-0002'),
  1::bigint,
  'the repeated key did not create a second ledger row'
);

insert into public.test_out (line) select ok(
  (select window_ends_at - window_started_at between interval '28 days' and interval '31 days' from public.usage_ledger where mutation_key = 'draft-key-0002'),
  'the draft allowance renews monthly'
);

insert into public.test_out (line) select is(
  (select (public.get_usage_summary('33333333-3333-4333-8333-333333333333')->'drafts')::jsonb - 'resetsAt'),
  '{"limit": 10, "consumed": 0, "reserved": 1, "remaining": 9}'::jsonb,
  'the usage summary reports the draft allowance'
);

insert into public.test_out (line) select ok(
  (public.get_usage_summary('33333333-3333-4333-8333-333333333333')::jsonb ?& array['planType', 'timezone', 'maxFileBytes', 'maxPagesPerDocument', 'generation', 'pages', 'chatMessages']),
  'every existing field of the usage summary is still there'
);

-- The existing allowances are unchanged: three study kits a month on free.
select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'generation', 3, 'generation-key-0001');
insert into public.test_out (line) select throws_ok(
  $$select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'generation', 1, 'generation-key-0002')$$,
  'P0001',
  'USAGE_LIMIT_EXCEEDED:generation:3:3',
  'the study-kit allowance is still 3 a month, untouched by drafts'
);

select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'chat_message', 15, 'chat-key-0001');
insert into public.test_out (line) select throws_ok(
  $$select private.reserve_usage('33333333-3333-4333-8333-333333333333', 'chat_message', 1, 'chat-key-0002')$$,
  'P0001',
  'USAGE_LIMIT_EXCEEDED:chat_message:15:15',
  'the daily chat allowance is still 15, unaffected by draft usage'
);

insert into public.test_out (line) select * from finish();

do $report$
declare r text;
begin
  select string_agg(line, E'\n' order by ctid) into r from public.test_out;
  raise exception E'REPORT\n%', r;
end;
$report$;

rollback;
