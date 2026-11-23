begin;

create extension if not exists pgtap with schema extensions;
create table public.test_out (line text);
grant all on public.test_out to authenticated;
insert into public.test_out (line) select plan(13);

insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'transfer-owner@example.test', '', now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'transfer-other@example.test', '', now(), now());

-- Counts the rows a statement changes. (PostgreSQL does not allow a data-changing WITH inside a sub-select.)
-- Created inside this transaction, so it disappears with the rollback at the end.
create function public.test_rows_changed(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
exception when others then
  -- an error is reported as -1 so the rest of the report still prints
  insert into public.test_out (line) values ('debug: statement raised ' || sqlerrm);
  return -1;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

insert into public.test_out (line) select lives_ok(
  $$insert into public.study_transfers (id, user_id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'omnave-2026-11-14.omnave', 1000, repeat('a', 64), 1, 2, 3, 0, true)$$,
  'the owner can register a pending transfer'
);

insert into public.test_out (line) select throws_ok(
  $$insert into public.study_transfers (user_id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history)
    values ('11111111-1111-4111-8111-111111111111', 'notes.pdf', 1000, repeat('a', 64), 1, 1, 1, 0, false)$$,
  '23514',
  null,
  'a file that is not a .omnave package is refused'
);

insert into public.test_out (line) select throws_ok(
  $$insert into public.study_transfers (user_id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history)
    values ('11111111-1111-4111-8111-111111111111', 'big.omnave', 52428801, repeat('a', 64), 1, 1, 1, 0, false)$$,
  '23514',
  null,
  'a file over 50 MiB is refused'
);

insert into public.test_out (line) select throws_ok(
  $$update public.study_transfers set status = 'ready' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'P0001',
  'TRANSFER_OBJECT_MISSING',
  'completing a transfer whose file is not in storage fails'
);

insert into public.test_out (line) select throws_ok(
  $$update public.study_transfers set size_bytes = 5 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'P0001',
  'TRANSFER_IMMUTABLE',
  'a registered transfer is immutable except for completion'
);

-- The file arrives in storage (set up as the table owner), at the declared size and in the owner's folder.
reset role;
insert into storage.objects (bucket_id, name, owner, metadata) values
  ('study_transfers', '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.omnave', '11111111-1111-4111-8111-111111111111', '{"size": 1000}');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

insert into public.test_out (line) select lives_ok(
  $$update public.study_transfers set status = 'ready' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'completing succeeds once the file is stored at the declared size'
);

insert into public.test_out (line)
select 'debug: row ' || id || ' status=' || status || ' completed_at=' || coalesce(completed_at::text, 'null') || ' visible_files=' || (select count(*) from storage.objects where bucket_id = 'study_transfers')
from public.study_transfers;

insert into public.test_out (line) select is(
  (select count(*) from public.study_transfers where status = 'ready' and completed_at is not null),
  1::bigint,
  'a completed transfer is ready and stamped'
);

insert into public.test_out (line) select is(
  public.test_rows_changed($q$update public.study_transfers set status = 'pending' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$q$),
  0::bigint,
  'a ready transfer cannot be moved back to pending'
);

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

insert into public.test_out (line) select is(
  (select count(*) from public.study_transfers),
  0::bigint,
  'another owner cannot see the transfer'
);

insert into public.test_out (line) select is(
  public.test_rows_changed($q$delete from public.study_transfers where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$q$),
  0::bigint,
  'another owner cannot delete the transfer'
);

insert into public.test_out (line) select is(
  (select count(*) from storage.objects where bucket_id = 'study_transfers'),
  0::bigint,
  'another owner cannot see the stored file'
);

-- Quota: five active transfers per account.
insert into public.test_out (line) select lives_ok(
  $$insert into public.study_transfers (user_id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history)
    select '22222222-2222-4222-8222-222222222222', 'q' || n || '.omnave', 1000, repeat('b', 64), 1, 1, 1, 0, false from generate_series(1, 5) n$$,
  'an account can hold five active transfers'
);

insert into public.test_out (line) select throws_ok(
  $$insert into public.study_transfers (user_id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history)
    values ('22222222-2222-4222-8222-222222222222', 'sixth.omnave', 1000, repeat('b', 64), 1, 1, 1, 0, false)$$,
  'P0001',
  'TRANSFER_QUOTA_COUNT',
  'a sixth active transfer is refused by the quota'
);

insert into public.test_out (line) select * from finish();
reset role;

-- The SQL editor shows only the last statement, so the whole report is raised as one message. Raising it also aborts the
-- transaction, which discards every row this test created. "ERROR: REPORT" below is the expected way for this test to end.
do $report$
declare r text;
begin
  select string_agg(line, E'
' order by ctid) into r from public.test_out;
  raise exception E'REPORT
%', r;
end;
$report$;

rollback;
