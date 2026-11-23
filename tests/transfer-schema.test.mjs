import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const migration = await readFile(new URL('../supabase/migrations/20261114120000_study_transfers.sql', import.meta.url), 'utf8');
const databaseTest = await readFile(new URL('../supabase/tests/study_transfers_test.sql', import.meta.url), 'utf8');

test('the migration is additive: no drop, delete, truncate or rewrite of existing objects', () => {
  assert.doesNotMatch(migration, /\b(drop|truncate)\b/i);
  assert.doesNotMatch(migration, /\bdelete\s+from\b/i);
  assert.doesNotMatch(migration, /alter\s+table\s+(?!public\.study_transfers)/i);
  assert.doesNotMatch(migration, /(create|alter)\s+policy[^;]*on\s+storage\.objects[^;]*for\s+update/i);
});

test('study_transfers is owner-scoped with RLS and explicit policies for every operation', () => {
  assert.match(migration, /create table if not exists public\.study_transfers/i);
  assert.match(migration, /alter table public\.study_transfers enable row level security/i);
  for (const operation of ['select', 'insert', 'update', 'delete']) {
    assert.match(migration, new RegExp(`create policy study_transfers_${operation}_own on public\\.study_transfers\\s+for ${operation} to authenticated`, 'i'), operation);
  }
  assert.match(migration, /user_id uuid not null references auth\.users\(id\) on delete cascade/i);
  assert.match(migration, /revoke all on table public\.study_transfers from anon/i);
});

test('rows hold only file metadata, never titles or content, and are bounded', () => {
  for (const column of ['file_name', 'size_bytes', 'sha256', 'package_schema_version', 'workspace_count', 'record_count', 'original_count', 'includes_history', 'status', 'expires_at', 'completed_at']) {
    assert.match(migration, new RegExp(`\\b${column}\\b`), column);
  }
  assert.doesNotMatch(migration, /\b(title|markdown|content|body)\b\s+(text|jsonb)/i);
  assert.match(migration, /size_bytes between 1 and 52428800/i);
  assert.match(migration, /sha256 ~ '\^\[0-9a-f\]\{64\}\$'/);
  assert.match(migration, /workspace_count between 1 and 100/i);
  assert.match(migration, /record_count between 0 and 5000/i);
  assert.match(migration, /original_count between 0 and 200/i);
  assert.match(migration, /status in \('pending', 'ready'\)/i);
  assert.match(migration, /\.omnave/);
});

test('quota, immutability and completion are enforced in the database, not only in the route', () => {
  assert.match(migration, /TRANSFER_QUOTA_COUNT/);
  assert.match(migration, /TRANSFER_QUOTA_BYTES/);
  assert.match(migration, />= 5/);
  assert.match(migration, /157286400/);
  assert.match(migration, /TRANSFER_IMMUTABLE/);
  assert.match(migration, /TRANSFER_STATUS/);
  assert.match(migration, /TRANSFER_EXPIRED/);
  assert.match(migration, /TRANSFER_OBJECT_MISSING/);
  assert.match(migration, /metadata->>'size'[\s\S]+from storage\.objects[\s\S]+bucket_id = 'study_transfers'/i);
  assert.match(migration, /before insert or update on public\.study_transfers/i);
  assert.match(migration, /set search_path = ''/i);
});

test('the bucket is private, capped at 50 MiB, owner-folder only, .omnave only, row first, and cannot be replaced', () => {
  assert.match(migration, /insert into storage\.buckets[\s\S]+'study_transfers'[\s\S]+false[\s\S]+52428800/i);
  assert.match(migration, /on conflict \(id\) do update set public = false/i);
  for (const operation of ['select', 'insert', 'delete']) {
    assert.match(migration, new RegExp(`create policy study_transfers_object_${operation}_own on storage\\.objects\\s+for ${operation} to authenticated`, 'i'), operation);
  }
  assert.doesNotMatch(migration, /on storage\.objects\s+for update/i);
  assert.match(migration, /\(storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
  assert.match(migration, /lower\(storage\.extension\(name\)\) = 'omnave'/i);
  assert.match(migration, /t\.storage_path = name[\s\S]+t\.status = 'pending'[\s\S]+t\.expires_at > now\(\)/i);
});

test('the database test proves another account cannot see, change or delete a transfer, and that rules hold', () => {
  for (const claim of ['another owner', 'quota', 'immutable', 'ready', 'size']) {
    assert.match(databaseTest, new RegExp(claim, 'i'), claim);
  }
  assert.match(databaseTest, /22222222-2222-4222-8222-222222222222/);
  assert.match(databaseTest, /set local role authenticated/i);
  assert.match(databaseTest, /select \* from finish\(\)/i);
});

test('the guard fix reads the stored path from the old row and changes nothing else', async () => {
  const fix = await readFile(new URL('../supabase/migrations/20261114130000_study_transfers_guard_fix.sql', import.meta.url), 'utf8');
  assert.match(fix, /create or replace function public\.study_transfers_guard\(\)/i);
  assert.match(fix, /o\.name = old\.storage_path/);
  assert.doesNotMatch(fix, /new\.storage_path/);
  assert.doesNotMatch(fix, /(drop|truncate)|delete\s+from|create\s+(table|policy)|alter\s+table/i);
  assert.match(fix, /TRANSFER_OBJECT_MISSING/);
});
