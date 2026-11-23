import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);
const migrationsDir = new URL('supabase/migrations/', repoRoot);
const migrationName = (await readdir(migrationsDir)).find((name) => name.endsWith('_anydoc_upload_persistence.sql'));

assert.ok(migrationName, 'Add the migration with `supabase migration new anydoc_upload_persistence`');

const migration = await readFile(new URL(migrationName, migrationsDir), 'utf8');
const databaseTest = await readFile(new URL('supabase/tests/study_upload_persistence_test.sql', repoRoot), 'utf8');
const generatedTypes = await readFile(new URL('types/database.generated.ts', repoRoot), 'utf8');

test('adds a unique per-owner upload idempotency key without changing existing note rows', () => {
  assert.match(migration, /add column if not exists upload_idempotency_key uuid/i);
  assert.match(migration, /create unique index if not exists idx_study_sources_user_upload_idempotency[\s\S]+\(user_id, upload_idempotency_key\)[\s\S]+where upload_idempotency_key is not null/i);
  assert.match(generatedTypes, /upload_idempotency_key: string \| null/);
  assert.match(generatedTypes, /create_upload_workspace:[\s\S]+?p_idempotency_key: string/);
});

test('allows only complete, owner-scoped, supported upload source records up to 50 MiB', () => {
  const policy = migration.match(/create policy study_sources_upload_insert[\s\S]*?;/i)?.[0];
  assert.ok(policy, 'upload source policy must exist');
  assert.match(policy, /to authenticated/i);
  assert.match(policy, /source_type\s*=\s*'upload'/i);
  assert.match(policy, /auth\.uid\(\)/i);
  assert.match(policy, /study_workspaces[\s\S]+workspace_id/i);
  assert.match(policy, /original_file_size between 1 and 52428800/i);
  assert.match(policy, /storage\.extension\(original_file_name\)/i);
  for (const extension of ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md']) {
    assert.match(policy, new RegExp(`'${extension}'`, 'i'), `supported extension ${extension} must be allowed`);
  }
  assert.match(policy, /upload_idempotency_key/i);
  assert.match(policy, /conversion_status\s*=\s*'pending'/i);
});

test('keeps originals private, owner-scoped, upload-only, and non-overwritable', () => {
  assert.match(migration, /create policy study_materials_insert_supported_own on storage\.objects[\s\S]*?for insert to authenticated/i);
  assert.match(migration, /bucket_id\s*=\s*'study_materials'/i);
  assert.match(migration, /storage\.foldername\(name\)\)\[1\]\s*=\s*\(select auth\.uid\(\)\)::text/i);
  assert.match(migration, /original_file_path\s*=\s*name/i);
  assert.doesNotMatch(migration, /for update to authenticated[\s\S]*?storage\.objects/i);
  assert.match(migration, /update storage\.buckets[\s\S]*?where id\s*=\s*'study_materials'/i);
  assert.match(migration, /public\s*=\s*false/i);
});

test('creates upload workspaces idempotently and rejects mismatched retries', () => {
  const rpc = migration.match(/create or replace function public\.create_upload_workspace[\s\S]*?\$\$;/i)?.[0];
  assert.ok(rpc, 'create_upload_workspace RPC must exist');
  assert.match(rpc, /security invoker/i);
  assert.match(rpc, /set search_path\s*=\s*''/i);
  assert.match(rpc, /pg_advisory_xact_lock/i);
  assert.match(rpc, /UPLOAD_IDEMPOTENCY_CONFLICT/i);
  assert.match(rpc, /upload_idempotency_key/i);
  assert.match(rpc, /UNAUTHENTICATED/i);
  assert.match(databaseTest, /retry reuses the same upload workspace and source/i);
  assert.match(databaseTest, /another user cannot read the upload source/i);
  assert.match(databaseTest, /another user cannot update the upload source/i);
  assert.match(databaseTest, /another user cannot upload to the owner''s source path/i);
  const plannedAssertions = Number(databaseTest.match(/select plan\((\d+)\)/i)?.[1]);
  const actualAssertions = [...databaseTest.matchAll(/\bselect\s+(?:is|ok|lives_ok|throws_ok)\s*\(/gi)].length;
  assert.equal(plannedAssertions, actualAssertions, 'pgTAP plan must match the assertion count');
});

test('migration and database test contain no destructive operations', () => {
  assert.doesNotMatch(migration, /\b(drop table|truncate|delete from)\b/i);
  assert.doesNotMatch(databaseTest, /\b(drop table|truncate|delete from)\b/i);
});
