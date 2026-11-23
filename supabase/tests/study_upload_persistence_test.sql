begin;

create extension if not exists pgtap with schema extensions;
select plan(22);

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
    'upload-owner@example.test',
    '',
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'upload-other@example.test',
    '',
    now(),
    now()
  );

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select lives_ok(
  $$ select public.create_upload_workspace(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'lecture.pptx',
    1048576,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) $$,
  'an authenticated user can create a supported upload source'
);

select is(
  (select count(*) from public.study_sources where source_type = 'upload'),
  1::bigint,
  'upload creation makes one source'
);

select is(
  (select count(*) from public.study_workspaces where title = 'lecture.pptx'),
  1::bigint,
  'upload creation makes one workspace'
);

select is(
  (select original_file_path from public.study_sources where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/source.pptx',
  'the stored object path is deterministic and scoped to the owner and idempotency key'
);

select is(
  (select conversion_status from public.study_sources where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'pending',
  'new upload sources wait for the conversion worker'
);

select lives_ok(
  $$ select public.create_upload_workspace(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'lecture.pptx',
    1048576,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) $$,
  'retrying with the same key and file returns the existing upload'
);

select is(
  (select count(*) from public.study_sources where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1::bigint,
  'retry reuses the same upload workspace and source'
);

select is(
  (select count(*) from public.study_workspaces where title = 'lecture.pptx'),
  1::bigint,
  'retry does not create a duplicate workspace'
);

select throws_ok(
  $$ select public.create_upload_workspace(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'payload.exe', 1024, 'application/octet-stream'
  ) $$,
  'P0001',
  'UPLOAD_FILE_TYPE_NOT_SUPPORTED',
  'unsupported file extensions are rejected'
);

select throws_ok(
  $$ select public.create_upload_workspace(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'oversized.pdf', 52428801, 'application/pdf'
  ) $$,
  'P0001',
  'UPLOAD_FILE_SIZE_NOT_SUPPORTED',
  'files over 50 MiB are rejected'
);

select throws_ok(
  $$ select public.create_upload_workspace(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'different.pptx', 1048576,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) $$,
  'P0001',
  'UPLOAD_IDEMPOTENCY_CONFLICT',
  'an idempotency key cannot be reused for a different file'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values (
       'study_materials',
       '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/source.pptx'
     ) $$,
  'the owner can upload an original to its recorded source path'
);

select throws_ok(
  $$ update public.study_sources
     set original_file_path = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/replaced.pptx'
     where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '42501',
  'new row violates row-level security policy for table "study_sources"',
  'an owner cannot rewrite its upload source metadata through direct table update'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values (
       'study_materials',
       '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/source.exe'
     ) $$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'unsupported extensions cannot be uploaded to the AnyDoc path'
);

select set_config(
  'test.owner_workspace_id',
  (select workspace_id::text from public.study_sources where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  true
);
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select is(
  (select count(*) from public.study_sources where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'another user cannot read the upload source'
);

select is(
  (with changed as (
    update public.study_sources
    set title = 'Cross-account overwrite'
    where upload_idempotency_key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    returning 1
  ) select count(*) from changed),
  0::bigint,
  'another user cannot update the upload source'
);

select throws_ok(
  $$ insert into public.study_sources (
       workspace_id, user_id, source_type, title, markdown, version,
       original_file_name, original_file_path, original_file_size, original_file_type,
       conversion_status, upload_idempotency_key
     ) values (
       current_setting('test.owner_workspace_id')::uuid,
       '22222222-2222-4222-8222-222222222222', 'upload', 'cross-account.pptx', '', 1,
       'cross-account.pptx',
       '22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/source.pptx',
       1024, 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
       'pending', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
     ) $$,
  '42501',
  'new row violates row-level security policy for table "study_sources"',
  'another user cannot attach an upload source to the owner workspace'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values (
       'study_materials',
       '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/source.pptx'
     ) $$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'another user cannot upload to the owner''s source path'
);

select is(
  (select count(*) from storage.objects where bucket_id = 'study_materials'),
  0::bigint,
  'another user cannot read the owner original object'
);

reset role;
set local role anon;

select throws_ok(
  $$ select public.create_upload_workspace(
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'anon.pdf', 1024, 'application/pdf'
     ) $$,
  '42501',
  'permission denied for function create_upload_workspace',
  'an unauthenticated role cannot create an upload source'
);

reset role;

select ok(
  (select not public from storage.buckets where id = 'study_materials'),
  'the study materials bucket remains private'
);

select ok(
  (select file_size_limit <= 52428800 from storage.buckets where id = 'study_materials'),
  'the study materials bucket has a 50 MiB maximum while preserving stricter caps'
);

select * from finish();
rollback;
