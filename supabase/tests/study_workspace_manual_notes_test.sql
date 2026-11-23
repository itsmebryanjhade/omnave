begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

create function pg_temp.try_update_owner_source()
returns bigint
language plpgsql
as $$
declare
  changed_rows bigint;
begin
  update public.study_sources
  set markdown = '# Cross-account overwrite'
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  get diagnostics changed_rows = row_count;
  return changed_rows;
end;
$$;

create function pg_temp.try_delete_owner_workspace()
returns bigint
language plpgsql
as $$
declare
  removed_rows bigint;
begin
  delete from public.study_workspaces
  where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  get diagnostics removed_rows = row_count;
  return removed_rows;
end;
$$;

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  created_at,
  updated_at
) values
  (
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'desk-owner@example.test',
    '',
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'desk-other@example.test',
    '',
    now(),
    now()
  );

insert into public.study_workspaces (
  id,
  user_id,
  title
) values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'Owner workspace'
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    '22222222-2222-4222-8222-222222222222',
    'Other workspace'
  );

insert into public.study_sources (
  id,
  workspace_id,
  user_id,
  source_type,
  title,
  markdown,
  version
) values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'note',
  'Owner note',
  '# Original',
  1
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select count(*) from public.study_workspaces),
  1::bigint,
  'an authenticated user sees only their own workspace'
);

select is(
  (select count(*) from public.study_sources),
  1::bigint,
  'an authenticated user sees only their own source'
);

select lives_ok(
  $$ select public.create_note_workspace('  Runtime note  ', '# Runtime') $$,
  'an authenticated user can create a note workspace'
);

select is(
  (select count(*) from public.study_workspaces where title = 'Runtime note'),
  1::bigint,
  'create_note_workspace trims and stores the title for the owner'
);

select is(
  (select count(*) from public.study_sources where title = 'Runtime note' and markdown = '# Runtime' and version = 1),
  1::bigint,
  'create_note_workspace creates the matching version-one note source'
);

select is(
  (
    select (public.update_note_source(
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      1,
      'Owner note updated',
      '# Updated'
    )).version
  ),
  2::bigint,
  'a matching expected version updates exactly once'
);

select is(
  (select markdown from public.study_sources where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  '# Updated',
  'the successful update stores the new Markdown'
);

select throws_ok(
  $$ select public.update_note_source(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    1,
    'Stale title',
    '# Stale'
  ) $$,
  'P0001',
  'SOURCE_VERSION_CONFLICT',
  'a stale expected version raises the stable conflict error'
);

select is(
  (select version from public.study_sources where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  2::bigint,
  'a rejected stale update does not increment the source version'
);

select throws_ok(
  $$ insert into public.study_sources (
    workspace_id,
    user_id,
    source_type,
    title,
    markdown
  ) values (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'upload',
    'Blocked upload',
    ''
  ) $$,
  '42501',
  'new row violates row-level security policy for table "study_sources"',
  'the first slice rejects uploaded sources through RLS'
);

select throws_ok(
  $$ update public.study_sources
     set source_type = 'upload'
     where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$,
  '42501',
  'new row violates row-level security policy for table "study_sources"',
  'the first slice prevents changing a note into an upload'
);

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select is(
  (select count(*) from public.study_workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'another user cannot read the owner workspace'
);

select is(
  (select count(*) from public.study_sources where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0::bigint,
  'another user cannot read the owner source'
);

select is(
  pg_temp.try_update_owner_source(),
  0::bigint,
  'another user cannot directly update the owner source'
);

select is(
  pg_temp.try_delete_owner_workspace(),
  0::bigint,
  'another user cannot delete the owner workspace'
);

select throws_ok(
  $$ select public.update_note_source(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    2,
    'Cross-account title',
    '# Cross-account overwrite'
  ) $$,
  'P0002',
  'SOURCE_NOT_FOUND',
  'another user cannot update the owner source through the RPC'
);

select throws_ok(
  $$ insert into public.study_sources (
    workspace_id,
    user_id,
    source_type,
    title,
    markdown
  ) values (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '22222222-2222-4222-8222-222222222222',
    'note',
    'Cross-account note',
    ''
  ) $$,
  '42501',
  'new row violates row-level security policy for table "study_sources"',
  'another user cannot attach a note to the owner workspace'
);

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

select is(
  (select markdown from public.study_sources where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  '# Updated',
  'cross-account attempts leave the owner source unchanged'
);

reset role;
set local role anon;

select throws_ok(
  $$ select * from public.study_workspaces $$,
  '42501',
  'permission denied for table study_workspaces',
  'an unauthenticated role cannot read workspaces'
);

select throws_ok(
  $$ select public.create_note_workspace('Anon note', '') $$,
  '42501',
  'permission denied for function create_note_workspace',
  'an unauthenticated role cannot call the creation RPC'
);

reset role;

select * from finish();
rollback;
