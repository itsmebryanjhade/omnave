import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const migration = await readFile(new URL('../supabase/migrations/20261023083735_manual_quiz_persistence.sql', import.meta.url), 'utf8');

test('manual quiz migration stores quiz definitions and ordered questions as owned rows', () => {
  assert.match(migration, /create table if not exists public\.manual_quizzes\s*\(/i);
  assert.match(migration, /create table if not exists public\.manual_quiz_questions\s*\(/i);
  assert.match(migration, /workspace_id uuid not null unique/i);
  assert.match(migration, /unique \(quiz_id, position\)/i);
  assert.match(migration, /foreign key \(workspace_id, user_id\)[\s\S]*study_workspaces\(id, user_id\)/i);
  assert.match(migration, /question_type text/i);
  assert.match(migration, /options jsonb/i);
  assert.match(migration, /correct_answer text/i);
});

test('manual quiz migration restricts direct access and guards atomic saves', () => {
  assert.match(migration, /alter table public\.manual_quizzes enable row level security/i);
  assert.match(migration, /alter table public\.manual_quiz_questions enable row level security/i);
  assert.match(migration, /revoke all on table public\.manual_quizzes from public, anon, authenticated/i);
  assert.match(migration, /revoke all on table public\.manual_quiz_questions from public, anon, authenticated/i);
  assert.match(migration, /using \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(migration, /create or replace function private\.save_manual_quiz/i);
  assert.match(migration, /manual_quiz_version_conflict/i);
  assert.match(migration, /p_expected_version/i);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/i);
  assert.doesNotMatch(migration, /manual_flashcard_sets/i, 'quiz migration must not depend on a later migration');
});
