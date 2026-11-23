import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOUD_DRAFT_LIMITS, CLOUD_DRAFT_NOTICE, allowanceOutcome, batchKey, cutSourceText, planCloudDraftJob, quoteLines } from '../features/desk/drafts/cloudDraftRules.ts';

const JOB = '33333333-3333-4333-a333-333333333333';
const para = (n, ch = 'a') => `${ch.repeat(n)}.`;
const refused = (input, code) => assert.throws(() => planCloudDraftJob(input), (error) => { assert.equal(error.code, code); return true; });

test('the limits are the decided ones', () => {
  assert.deepEqual([CLOUD_DRAFT_LIMITS.cardsPerBatch, CLOUD_DRAFT_LIMITS.minCards, CLOUD_DRAFT_LIMITS.maxCards, CLOUD_DRAFT_LIMITS.maxChars], [10, 10, 50, 12000]);
});

test('one credit is one batch of ten cards, and the quote is a fixed rule', () => {
  const text = 'Mitochondria make ATP for the cell. '.repeat(10);
  for (const [cards, credits] of [[10, 1], [20, 2], [30, 3], [40, 4], [50, 5]]) {
    const job = planCloudDraftJob({ cards, text });
    assert.deepEqual([job.batches, job.credits, job.cards], [credits, credits, cards]);
  }
});

test('a bad card count or too little text is refused with a specific code', () => {
  const text = 'x '.repeat(100);
  refused({ cards: 0, text }, 'CLOUD_DRAFT_INVALID_COUNT');
  refused({ cards: 5, text }, 'CLOUD_DRAFT_INVALID_COUNT');
  refused({ cards: 15, text }, 'CLOUD_DRAFT_INVALID_COUNT');
  refused({ cards: 60, text }, 'CLOUD_DRAFT_INVALID_COUNT');
  refused({ cards: 10.5, text }, 'CLOUD_DRAFT_INVALID_COUNT');
  refused({ cards: 10, text: '' }, 'CLOUD_DRAFT_TEXT_TOO_SHORT');
  refused({ cards: 10, text: '   \n  ' }, 'CLOUD_DRAFT_TEXT_TOO_SHORT');
  refused({ cards: 10, text: 'short note' }, 'CLOUD_DRAFT_TEXT_TOO_SHORT');
  refused({ cards: 10, text: 5 }, 'CLOUD_DRAFT_TEXT_TOO_SHORT');
});

test('text within the limit is sent whole and normalised; nothing is cut', () => {
  const cut = cutSourceText(`  line one\r\n\r\nline two  `);
  assert.deepEqual(cut, { text: 'line one\n\nline two', truncated: false, originalLength: 18 });
  const exactly = cutSourceText('a'.repeat(12000));
  assert.equal(exactly.truncated, false);
  assert.equal(exactly.text.length, 12000);
});

test('longer text is cut at a paragraph, then a sentence, then a word, and the learner is told how much was used', () => {
  const paragraphs = `${para(7000)}\n\n${para(7000, 'b')}`;
  const byParagraph = cutSourceText(paragraphs);
  assert.equal(byParagraph.truncated, true);
  assert.equal(byParagraph.text, para(7000));
  assert.equal(byParagraph.originalLength, paragraphs.length);

  const sentences = `${'Word '.repeat(2000)}Ends here. Another sentence follows and goes on. ${'More '.repeat(1000)}`;
  const bySentence = cutSourceText(sentences);
  assert.ok(bySentence.truncated && bySentence.text.length <= 12000);
  assert.match(bySentence.text, /(\.|More|Word)$/);

  const words = 'abc '.repeat(5000);
  const byWord = cutSourceText(words);
  assert.ok(byWord.text.length <= 12000 && byWord.text.endsWith('abc'));

  const solid = cutSourceText('x'.repeat(20000));
  assert.equal(solid.text.length, 12000);
});

test('a cut never splits an emoji or other surrogate pair', () => {
  const text = `${'a'.repeat(11999)}😀${'b'.repeat(500)}`;
  const cut = cutSourceText(text);
  assert.ok(!/[\ud800-\udbff]$/.test(cut.text));
  assert.ok(cut.text.length <= 12000);
});

test('the plan reports the text it will send and whether it was cut', () => {
  const long = `${'Sentence about cells. '.repeat(1000)}`;
  const job = planCloudDraftJob({ cards: 20, text: long });
  assert.equal(job.truncated, true);
  assert.equal(job.charsSent, job.text.length);
  assert.ok(job.charsSent <= 12000 && job.originalLength === long.trim().length);
});

test('the allowance tells whether the whole job, part of it, or none can run', () => {
  assert.deepEqual(allowanceOutcome(5, 3), { kind: 'enough', batchesPossible: 3 });
  assert.deepEqual(allowanceOutcome(3, 3), { kind: 'enough', batchesPossible: 3 });
  assert.deepEqual(allowanceOutcome(2, 5), { kind: 'partial', batchesPossible: 2 });
  assert.deepEqual(allowanceOutcome(0, 1), { kind: 'none', batchesPossible: 0 });
  assert.deepEqual(allowanceOutcome(-4, 1), { kind: 'none', batchesPossible: 0 });
});

test('batch keys are stable, unique per batch and attempt, and need a real job ID', () => {
  assert.equal(batchKey(JOB, 0, 1), `${JOB}:0:1`);
  assert.equal(batchKey(JOB, 0, 1), batchKey(JOB, 0, 2));
  assert.notEqual(batchKey(JOB, 0, 1), batchKey(JOB, 1, 1));
  assert.throws(() => batchKey('not-a-uuid', 0, 1), (error) => error.code === 'CLOUD_DRAFT_INVALID_JOB');
  assert.throws(() => batchKey(JOB, -1, 1), (error) => error.code === 'CLOUD_DRAFT_INVALID_JOB');
  assert.throws(() => batchKey(JOB, 0, 0), (error) => error.code === 'CLOUD_DRAFT_INVALID_JOB');
});

test('the notice says it runs in the cloud, what is sent, what Omnave keeps, how charging works, and that review comes first', () => {
  for (const pattern of [/cloud/i, /sent to an AI provider/i, /Omnave does not keep it/i, /one credit/i, /refunded/i, /saved on this device/i, /review/i]) {
    assert.match(CLOUD_DRAFT_NOTICE, pattern);
  }
  assert.doesNotMatch(CLOUD_DRAFT_NOTICE, /provider (does not|doesn't) (keep|store)/i, 'the provider\'s own retention is not claimed');
});

test('the quote lines are exact and honest about partial charging and about cut text', () => {
  const job = planCloudDraftJob({ cards: 30, text: 'Sentence about cells. '.repeat(1000) });
  const lines = quoteLines(job, 10).join(' ');
  assert.match(lines, /3 credits/);
  assert.match(lines, /up to 30 cards/);
  assert.match(lines, /only for batches that finish/i);
  assert.match(lines, /only the first [0-9,]+ of 21,999 characters/); // cut at a sentence end, so a little under the 12,000 limit
  assert.match(lines, /10 credits left/);
  const short = quoteLines(planCloudDraftJob({ cards: 10, text: 'Mitochondria make ATP. '.repeat(10) }), 1).join(' ');
  assert.match(short, /1 credit\b/);
  assert.doesNotMatch(short, /credits\b.*cut|12,000 of/);
  const low = quoteLines(job, 2).join(' ');
  assert.match(low, /2 credits left/);
  assert.match(low, /stop after 2 batches/i);
  assert.match(quoteLines(job, 0).join(' '), /no credits left/i);
});
