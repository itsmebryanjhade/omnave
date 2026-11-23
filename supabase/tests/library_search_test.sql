begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'library-owner@example.test', '', now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'library-other@example.test', '', now(), now());

insert into public.study_workspaces (id, user_id, title) values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Biology'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'Other biology');

insert into public.study_sources (workspace_id, user_id, source_type, title, markdown) values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'note', 'Biology', 'Mitochondria generate cellular energy.'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'note', 'Other biology', 'Photosynthesis converts light to energy.');

select ok(
  to_regclass('public.idx_study_sources_markdown_fts') is not null,
  'source Markdown full-text search has a GIN index'
);

select is(
  (
    select count(*)
    from public.study_sources
    where to_tsvector('simple', markdown) @@ plainto_tsquery('simple', 'mitochondria')
  ),
  1::bigint,
  'search finds matching source Markdown without changing source rows'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select count(*) from public.study_sources),
  1::bigint,
  'authenticated Library reads remain limited to the current owner by RLS'
);

select is(
  (select count(*) from public.study_sources where workspace_id = '44444444-4444-4444-8444-444444444444'),
  0::bigint,
  'a user cannot search another owner’s source Markdown'
);

select * from finish();
rollback;
