import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const migration = await readFile(new URL('../supabase/migrations/20261114140000_cloud_draft_allowance.sql', import.meta.url), 'utf8');
const original = await readFile(new URL('../supabase/migrations/20261004121308_phase4_usage_entitlements_progress.sql', import.meta.url), 'utf8');
const databaseTest = await readFile(new URL('../supabase/tests/cloud_draft_allowance_test.sql', import.meta.url), 'utf8');

test('the migration only adds: a usage resource, a plan column, two default values, and replaces two functions', () => {
  assert.doesNotMatch(migration, /\b(drop|truncate)\b/i);
  assert.doesNotMatch(migration, /\bdelete\s+from\b/i);
  assert.doesNotMatch(migration, /create\s+table|create\s+policy|revoke|grant/i);
  const alters = [...migration.matchAll(/alter\s+(table|type)\s+(\S+)/gi)].map((m) => m[2]);
  assert.deepEqual(alters.sort(), ['public.plan_entitlements', 'public.usage_resource']);
  // Top-level statements only: the replaced functions keep their original internal updates (for example, expiring old reservations).
  const topLevel = migration.slice(0, migration.indexOf('create or replace function'));
  const updates = [...topLevel.matchAll(/^\s*update\s+(\S+)/gim)].map((m) => m[1]);
  assert.ok(updates.every((table) => table === 'public.plan_entitlements'), updates.join(','));
  const functions = [...migration.matchAll(/create or replace function\s+(\S+?)\(/gi)].map((m) => m[1]);
  assert.deepEqual(functions.sort(), ['private.reserve_usage', 'public.get_usage_summary']);
});

test('the new resource and the per-plan allowance exist with the decided defaults', () => {
  assert.match(migration, /alter type public\.usage_resource add value if not exists 'draft'/i);
  assert.match(migration, /add column if not exists draft_limit integer not null default 10 check \(draft_limit > 0\)/i);
  assert.match(migration, /set draft_limit = 200\s+where plan_type = 'pro'/i);
});

test('reservations for the new resource use the new limit, never the chat limit, and existing resources are unchanged', () => {
  const reserve = migration.slice(migration.indexOf('create or replace function private.reserve_usage'), migration.indexOf('create or replace function public.get_usage_summary'));
  assert.match(reserve, /when 'draft' then v_entitlement\.draft_limit/);
  for (const line of ["when 'generation' then v_entitlement.generation_limit", "when 'pages' then v_entitlement.page_limit", 'else v_entitlement.chat_message_limit']) {
    assert.ok(reserve.includes(line), line);
  }
  for (const keep of ['INVALID_USAGE_RESERVATION', 'PROFILE_NOT_FOUND', 'USAGE_LIMIT_EXCEEDED', "state = 'EXPIRED'", 'security definer set search_path']) {
    assert.ok(reserve.includes(keep), keep);
  }
  // Apart from the one added branch, the body is the original one.
  const strip = (text) => text.replace(/\s+/g, ' ');
  const originalBody = original.slice(original.indexOf('create or replace function private.reserve_usage'), original.indexOf('create or replace function private.settle_usage'));
  assert.equal(strip(reserve.trim()).replace(" when 'draft' then v_entitlement.draft_limit", ''), strip(originalBody.trim()));
});

test('the usage summary gains a drafts block and keeps every existing field', () => {
  const summary = migration.slice(migration.indexOf('create or replace function public.get_usage_summary'));
  for (const key of ["'planType'", "'timezone'", "'maxFileBytes'", "'maxPagesPerDocument'", "'generation'", "'pages'", "'chatMessages'", "'drafts'"]) {
    assert.ok(summary.includes(key), key);
  }
  assert.match(summary, /v_e\.draft_limit/);
  assert.match(summary, /resource='draft'|resource = 'draft'/);
  assert.match(summary, /usage_window\('draft'/);
});

test('the database test covers the limit, the refund, existing allowances and the summary', () => {
  for (const claim of ['draft', 'refund', 'USAGE_LIMIT_EXCEEDED', 'generation', 'chat', 'summary', 'finish']) {
    assert.match(databaseTest, new RegExp(claim, 'i'), claim);
  }
  assert.match(databaseTest, /rollback/i);
});
