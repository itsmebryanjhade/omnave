import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const worker = await readFile(new URL('lib/inngest/convertUploadedSource.ts', root), 'utf8');
const registry = await readFile(new URL('app/api/inngest/route.ts', root), 'utf8');
const repository = await readFile(new URL('features/desk/server/uploadConversionRepository.ts', root), 'utf8');

test('registers a singleton conversion worker with bounded concurrency and retries', () => {
  assert.match(worker, /event:\s*'desk\/upload\.convert'/);
  assert.match(worker, /singleton:\s*\{\s*key:\s*'event\.data\.sourceId',\s*mode:\s*'skip'/);
  assert.match(worker, /concurrency:\s*1/);
  assert.match(worker, /retries:\s*2/);
  assert.match(registry, /convertUploadedSource/);
});

test('conversion stays local and does not mutate or remove the stored original', () => {
  assert.match(repository, /toMarkdownBytes|storage\.from\('study_materials'\)\.download/);
  assert.doesNotMatch(repository, /\.upload\(|\.upsert\(|\.remove\(/);
  assert.doesNotMatch(worker, /generateOverview|generateAssessments|openai|groq|GoogleGenAI/i);
});
