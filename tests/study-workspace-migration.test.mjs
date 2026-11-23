import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);
const migrationsDir = new URL('supabase/migrations/', repoRoot);

async function findMigrationFile() {
  const files = await readdir(migrationsDir);
  const match = files.find((f) => f.includes('study_workspace_manual_notes.sql'));
  if (!match) {
    throw new Error('Migration file matching *study_workspace_manual_notes.sql not found');
  }
  return readFile(new URL(match, migrationsDir), 'utf8');
}

function extractPolicy(sql, name) {
  const regex = new RegExp(`create policy ["']?${name}["']?[\\s\\S]*?;`, 'i');
  const match = sql.match(regex);
  if (!match) {
    throw new Error(`Policy "${name}" not found in migration`);
  }
  return match[0];
}

function extractFunction(sql, name) {
  const regex = new RegExp(`create or replace function public\\.${name}[\\s\\S]*?\\$\\$;`, 'i');
  const match = sql.match(regex);
  if (!match) {
    throw new Error(`Function "${name}" not found in migration`);
  }
  return match[0];
}

test('study workspace manual notes migration exists', async () => {
  const sql = await findMigrationFile();
  assert.ok(sql.length > 0, 'Migration file should not be empty');
});

test('defines additive study_workspaces table with required columns, constraints, and unique owner key', async () => {
  const sql = await findMigrationFile();
  assert.match(sql, /create table if not exists public\.study_workspaces/i);
  assert.match(sql, /id\s+uuid\s+primary\s+key/i);
  assert.match(sql, /user_id\s+uuid\s+not\s+null\s+references\s+auth\.users\s*\(\s*id\s*\)\s+on\s+delete\s+cascade/i);
  assert.match(sql, /title\s+text\s+not\s+null/i);
  assert.match(sql, /last_opened_tab\s+text\s+not\s+null/i);
  assert.match(sql, /check\s*\(\s*last_opened_tab\s+in\s*\(\s*'note'\s*,\s*'summary'\s*,\s*'flashcards'\s*,\s*'quiz'\s*,\s*'tutor'\s*\)\s*\)/i);
  assert.match(sql, /last_position\s+jsonb/i);
  assert.match(sql, /created_at\s+timestamptz/i);
  assert.match(sql, /updated_at\s+timestamptz/i);
  assert.match(sql, /unique\s*\(\s*id\s*,\s*user_id\s*\)/i, 'Must have unique (id, user_id) for composite foreign key');
});

test('defines additive study_sources table with controlled constraints and non-redundant composite foreign key', async () => {
  const sql = await findMigrationFile();
  assert.match(sql, /create table if not exists public\.study_sources/i);
  assert.match(sql, /id\s+uuid\s+primary\s+key/i);
  assert.match(sql, /workspace_id\s+uuid\s+not\s+null/i);
  assert.match(sql, /user_id\s+uuid\s+not\s+null\s+references\s+auth\.users\s*\(\s*id\s*\)\s+on\s+delete\s+cascade/i);
  assert.match(sql, /source_type\s+text\s+not\s+null/i);
  assert.match(sql, /check\s*\(\s*source_type\s+in\s*\(\s*'note'\s*,\s*'upload'\s*\)\s*\)/i);
  assert.match(sql, /markdown\s+text\s+not\s+null/i);
  assert.match(sql, /version\s+bigint\s+not\s+null/i);
  assert.match(sql, /conversion_status\s+text/i);

  // Controlled upload metadata constraints
  assert.match(sql, /original_file_size\s+bigint/i);
  assert.match(sql, /check\s*\(\s*original_file_size\s+is\s+null\s+or\s+original_file_size\s*>=\s*0\s*\)/i);
  assert.match(sql, /file_metadata\s+jsonb\s+not\s+null\s+default\s+'\{\}'::jsonb/i);

  // Composite foreign key to (id, user_id) on study_workspaces
  assert.match(sql, /foreign\s+key\s*\(\s*workspace_id\s*,\s*user_id\s*\)\s+references\s+public\.study_workspaces\s*\(\s*id\s*,\s*user_id\s*\)\s+on\s+delete\s+cascade/i);

  // Remove redundant separate foreign key on workspace_id alone
  assert.doesNotMatch(sql, /workspace_id\s+uuid\s+not\s+null\s+references\s+public\.study_workspaces/i, 'Redundant single-column FK on workspace_id must be removed');
});

test('enables RLS and inspects all eight individual policies for authenticated ownership', async () => {
  const sql = await findMigrationFile();
  assert.match(sql, /alter table public\.study_workspaces enable row level security/i);
  assert.match(sql, /alter table public\.study_sources enable row level security/i);

  const policyNames = [
    'study_workspaces_select',
    'study_workspaces_insert',
    'study_workspaces_update',
    'study_workspaces_delete',
    'study_sources_select',
    'study_sources_insert',
    'study_sources_update',
    'study_sources_delete',
  ];

  for (const name of policyNames) {
    const policySql = extractPolicy(sql, name);
    assert.match(policySql, /to authenticated/i, `Policy ${name} must target authenticated`);
    assert.match(policySql, /\(select auth\.uid\(\)\)\s*=\s*user_id/i, `Policy ${name} must enforce (select auth.uid()) = user_id`);
  }

  // UPDATE policies require both USING and WITH CHECK
  const wsUpdate = extractPolicy(sql, 'study_workspaces_update');
  assert.match(wsUpdate, /using\s*\(/i, 'study_workspaces_update must have USING clause');
  assert.match(wsUpdate, /with check\s*\(/i, 'study_workspaces_update must have WITH CHECK clause');

  const srcUpdate = extractPolicy(sql, 'study_sources_update');
  assert.match(srcUpdate, /using\s*\(/i, 'study_sources_update must have USING clause');
  assert.match(srcUpdate, /with check\s*\(/i, 'study_sources_update must have WITH CHECK clause');

  // Source INSERT and UPDATE policies must restrict source_type to 'note' and verify workspace ownership
  const srcInsert = extractPolicy(sql, 'study_sources_insert');
  assert.match(srcInsert, /source_type\s*=\s*'note'/i, 'study_sources_insert must require source_type = note');
  assert.match(srcInsert, /study_workspaces[\s\S]*?workspace_id[\s\S]*?auth\.uid\(\)/i, 'study_sources_insert must verify workspace ownership');

  assert.match(srcUpdate, /source_type\s*=\s*'note'/i, 'study_sources_update must require source_type = note');
  assert.match(srcUpdate, /study_workspaces[\s\S]*?workspace_id[\s\S]*?auth\.uid\(\)/i, 'study_sources_update must verify workspace ownership');
});

test('defines required indexes on user_id, workspace_id, and updated_at desc', async () => {
  const sql = await findMigrationFile();
  assert.match(sql, /create index if not exists idx_study_workspaces_user_updated\s+on\s+public\.study_workspaces\s*\(\s*user_id\s*,\s*updated_at\s+desc\s*\)/i);
  assert.match(sql, /create index if not exists idx_study_sources_user_updated\s+on\s+public\.study_sources\s*\(\s*user_id\s*,\s*updated_at\s+desc\s*\)/i);
  assert.match(sql, /create index if not exists idx_study_sources_workspace_updated\s+on\s+public\.study_sources\s*\(\s*workspace_id\s*,\s*updated_at\s+desc\s*\)/i);
});

test('defines create_note_workspace function with security invoker, btrim, and empty search path', async () => {
  const sql = await findMigrationFile();
  const fnSql = extractFunction(sql, 'create_note_workspace');

  assert.match(fnSql, /security invoker/i);
  assert.doesNotMatch(fnSql, /security definer/i);
  assert.match(fnSql, /set search_path\s*=\s*''/i);
  assert.match(fnSql, /auth\.uid\(\)/i, 'Must invoke auth.uid()');
  assert.match(fnSql, /(?:auth\.uid\(\)\s+is\s+null|v_user_id\s+is\s+null)/i, 'Must check for null auth.uid() and reject');
  assert.match(fnSql, /UNAUTHENTICATED/i, 'Must raise UNAUTHENTICATED exception on null user');
  assert.match(fnSql, /pg_catalog\.btrim/i, 'Must use pg_catalog.btrim');
  assert.doesNotMatch(fnSql, /pg_catalog\.trim\b/i, 'Must not use pg_catalog.trim');
  assert.match(fnSql, /public\.study_workspaces/i);
  assert.match(fnSql, /public\.study_sources/i);

  // Revoke public/anon and grant authenticated
  assert.match(sql, /revoke all on function public\.create_note_workspace[\s\S]*?from public/i);
  assert.match(sql, /revoke all on function public\.create_note_workspace[\s\S]*?from anon/i);
  assert.match(sql, /grant execute on function public\.create_note_workspace[\s\S]*?to authenticated/i);
});

test('defines update_note_source function with optimistic concurrency and P0001 error code', async () => {
  const sql = await findMigrationFile();
  const fnSql = extractFunction(sql, 'update_note_source');

  assert.match(fnSql, /security invoker/i);
  assert.doesNotMatch(fnSql, /security definer/i);
  assert.match(fnSql, /set search_path\s*=\s*''/i);
  assert.match(fnSql, /auth\.uid\(\)/i, 'Must invoke auth.uid()');
  assert.match(fnSql, /(?:auth\.uid\(\)\s+is\s+null|v_user_id\s+is\s+null)/i, 'Must check for null auth.uid() and reject');
  assert.match(fnSql, /UNAUTHENTICATED/i, 'Must raise UNAUTHENTICATED exception on null user');
  assert.match(fnSql, /version\s*=\s*version\s*\+\s*1/i);
  assert.match(fnSql, /SOURCE_VERSION_CONFLICT/);
  assert.doesNotMatch(fnSql, /40001/, 'Must not use SQLSTATE 40001 (serialization failure)');
  assert.match(fnSql, /P0001/i, 'Must use stable application exception SQLSTATE P0001');

  // Revoke public/anon and grant authenticated
  assert.match(sql, /revoke all on function public\.update_note_source[\s\S]*?from public/i);
  assert.match(sql, /revoke all on function public\.update_note_source[\s\S]*?from anon/i);
  assert.match(sql, /grant execute on function public\.update_note_source[\s\S]*?to authenticated/i);
});

test('migration contains no destructive operations and no DROP TRIGGER', async () => {
  const sql = await findMigrationFile();
  assert.doesNotMatch(sql, /drop table/i);
  assert.doesNotMatch(sql, /drop trigger/i, 'Brand-new tables must not drop triggers');
  assert.doesNotMatch(sql, /truncate/i);
  assert.doesNotMatch(sql, /alter table public\.materials drop/i);
  assert.doesNotMatch(sql, /alter table public\.profiles drop/i);
});
