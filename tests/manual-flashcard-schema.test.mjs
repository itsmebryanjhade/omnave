import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

const migrationsDir = new URL('../supabase/migrations/', import.meta.url);

async function readFlashcardMigration() {
  const files = await readdir(migrationsDir);
  const file = files.find((name) => name.includes('manual_flashcards_review'));
  assert.ok(file, 'manual flashcard migration should exist');
  return readFile(new URL(file, migrationsDir), 'utf8');
}

test('manual flashcard schema is additive, normalized, ordered, and ownership-scoped', async () => {
  const sql = await readFlashcardMigration();

  for (const table of [
    'manual_flashcard_sets',
    'manual_flashcards',
    'flashcard_review_sessions',
    'flashcard_review_events',
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`, 'i'));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
    assert.match(sql, new RegExp(`create policy [\\s\\S]*?on public\\.${table}[\\s\\S]*?for select to authenticated`, 'i'));
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from public, anon, authenticated`, 'i'));
    assert.match(sql, new RegExp(`grant select on table public\\.${table} to authenticated`, 'i'));
    assert.doesNotMatch(sql, new RegExp(`grant [^;]*(insert|update|delete)[^;]* on table public\\.${table} to authenticated`, 'i'));
    assert.doesNotMatch(sql, new RegExp(`create policy [\\s\\S]*?on public\\.${table}[\\s\\S]*?for (insert|update|delete) to authenticated`, 'i'));
  }

  assert.match(sql, /unique\s*\(\s*set_id\s*,\s*position\s*\)/i);
  assert.match(sql, /unique\s*\(\s*session_id\s*,\s*idempotency_key\s*\)/i);
  assert.match(sql, /check\s*\(\s*rating\s+in\s*\(\s*'again'\s*,\s*'hard'\s*,\s*'good'\s*,\s*'easy'\s*\)\s*\)/i);
  assert.doesNotMatch(sql, /drop table|truncate|alter table public\.materials\s+drop/i);
});

test('public flashcard RPCs are invoker functions backed by private guarded functions', async () => {
  const sql = await readFlashcardMigration();
  const config = await readFile(new URL('../supabase/config.toml', import.meta.url), 'utf8');
  const names = [
    'create_manual_flashcard_set',
    'save_manual_flashcard_set',
    'delete_manual_flashcard_set',
    'start_flashcard_review_session',
    'record_flashcard_review_event',
    'complete_flashcard_review_session',
  ];

  for (const name of names) {
    const apiFunction = sql.match(new RegExp(`create or replace function public\\.${name}[\\s\\S]*?\\$\\$;`, 'i'))?.[0];
    const internalFunction = sql.match(new RegExp(`create or replace function private\\.${name}[\\s\\S]*?\\$\\$;`, 'i'))?.[0];
    assert.ok(apiFunction, `${name} should have an exposed wrapper`);
    assert.match(apiFunction, /security invoker/i, `${name} wrapper must run as the caller`);
    assert.match(apiFunction, /set search_path\s*=\s*''/i, `${name} wrapper must use a fixed search path`);
    assert.ok(internalFunction, `${name} should have a private implementation`);
    assert.match(internalFunction, /security definer/i, `${name} private implementation must perform narrowly scoped writes`);
    assert.match(internalFunction, /set search_path\s*=\s*''/i, `${name} private implementation must use a fixed search path`);
    assert.match(internalFunction, /auth\.uid\(\)/i, `${name} private implementation must check the authenticated user`);
    assert.match(sql, new RegExp(`revoke all on function private\\.${name}[\\s\\S]*?from public`, 'i'));
    assert.match(sql, new RegExp(`grant execute on function private\\.${name}[\\s\\S]*?to authenticated`, 'i'));
    assert.match(sql, new RegExp(`revoke all on function public\\.${name}[\\s\\S]*?from public`, 'i'));
    assert.match(sql, new RegExp(`grant execute on function public\\.${name}[\\s\\S]*?to authenticated`, 'i'));
  }

  assert.doesNotMatch(config, /schemas\s*=\s*\[[^\]]*"private"/i, 'private RPC implementations must not be exposed through the Data API');
  assert.match(sql, /FLASHCARD_SET_VERSION_CONFLICT/);
  assert.match(sql, /IDEMPOTENCY_KEY_REUSED/);
  assert.match(sql, /SESSION_INCOMPLETE/);
});
