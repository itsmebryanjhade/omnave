import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const migration = await readFile(new URL('../supabase/migrations/20261023101539_library_source_search.sql', import.meta.url), 'utf8');
const databaseTest = await readFile(new URL('../supabase/tests/library_search_test.sql', import.meta.url), 'utf8');

test('Library search adds only an in-place GIN index for source Markdown', () => {
  assert.match(migration, /create index if not exists idx_study_sources_markdown_fts[\s\S]+using gin \(to_tsvector\('simple', markdown\)\)/i);
  assert.doesNotMatch(migration, /\b(drop|truncate|delete|update|insert)\b/i);
});

test('database test checks indexed full-text matches without data-copy statements', () => {
  assert.match(databaseTest, /to_tsvector\('simple', markdown\) @@ plainto_tsquery\('simple', 'mitochondria'\)/i);
  assert.match(databaseTest, /to_regclass\('public\.idx_study_sources_markdown_fts'\)/i);
  assert.match(databaseTest, /limited to the current owner by RLS/i);
  assert.match(databaseTest, /cannot search another owner/i);
  assert.doesNotMatch(databaseTest, /\b(update|delete from|truncate|copy)\b/i);
});
