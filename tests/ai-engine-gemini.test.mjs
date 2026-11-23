import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const engine = await readFile(new URL('../lib/ai-engine.ts', import.meta.url), 'utf8');
const drafts = await readFile(new URL('../features/desk/server/draftEngine.ts', import.meta.url), 'utf8');

test('Gemini uses the stable fast model, not the overloaded preview models that stalled in real calls', () => {
  assert.match(engine, /gemini: "gemini-2\.5-flash"/);
  assert.doesNotMatch(engine, /gemini: "gemini-3\.[0-9]+-flash"/);
});

test('a Gemini request has a real timeout that cancels the call, and it is not silently retried for half a minute', () => {
  assert.match(engine, /httpOptions: \{ timeout: timeoutMs, retryOptions: \{ attempts: 1 \} \}/);
});

test('each request can set its own timeout, with the old 35 s as the default', () => {
  assert.match(engine, /timeoutMs\?: number/);
  assert.match(engine, /timeoutMs = 35_000/);
  assert.match(engine, /request\.timeoutMs/);
});

test('flashcard drafts give a provider 20 s, so a failure falls back to the next provider quickly', () => {
  assert.match(drafts, /timeoutMs: 20_000/);
});

test('a study kit asks for 50 items in one call, so it gets 90 s; a real call needed about 35 s and a shorter deadline cut it off', () => {
  const assessments = engine.slice(engine.indexOf('export async function generateAssessments'));
  assert.match(assessments, /timeoutMs: 90_000/);
  const overview = engine.slice(engine.indexOf('export async function generateOverview'), engine.indexOf('export async function generateAssessments'));
  assert.doesNotMatch(overview, /timeoutMs/, 'the overview answers in about 11 s and keeps the default');
});

test('Groq is asked to think briefly: with its default thinking the model returned an empty answer for every real study-kit prompt', () => {
  const groq = engine.slice(engine.indexOf('if (provider === "groq")'), engine.indexOf('const client = new OpenAI'));
  assert.match(groq, /reasoning_effort: "low"/);
  assert.match(groq, /response_format: \{ type: "json_schema"/);
});
