import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDrafts, clozeFromSelection, draftsToCards, parseTable, parseTermDefinitions } from '../features/desk/templates/drafts.ts';
import { normalizeFlashcardSet } from '../features/desk/storage/flashcardLogic.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const seq = () => { let n = 0; return () => id(++n); };
const pairs = (cards) => cards.map((c) => [c.front, c.back]);

test('Term :: Definition lines become cards in order, with bullets tolerated and text trimmed', () => {
  const md = '# Biology\n\nMitochondria :: Makes ATP\n- Nucleus  ::  Stores DNA \n* Ribosome :: Builds proteins\n';
  const { cards, skipped } = parseTermDefinitions(md, seq());
  assert.deepEqual(pairs(cards), [['Mitochondria', 'Makes ATP'], ['Nucleus', 'Stores DNA'], ['Ribosome', 'Builds proteins']]);
  assert.deepEqual(cards.map((c) => c.line), [3, 4, 5]);
  assert.ok(cards.every((c) => c.source === 'term-definition'));
  assert.deepEqual(skipped, []);
});

test('prose, code blocks and code-like :: are never turned into cards or reported', () => {
  const md = 'Plain sentence with no marker.\nUse std::vector in C++.\n```\nkey :: value\n```\n~~~\nother :: thing\n~~~\nAfter the code.';
  assert.deepEqual(parseTermDefinitions(md, seq()), { cards: [], skipped: [] });
  assert.deepEqual(buildDrafts('Nothing to find here.\nJust notes.', seq()), { cards: [], skipped: [] });
});

test('lines that look like cards but are incomplete or ambiguous are skipped and reported, never guessed', () => {
  const md = 'Term ::\n:: Definition only\nA :: B :: C\nGood :: Pair\nLonely term :: ' + 'x'.repeat(4001);
  const { cards, skipped } = parseTermDefinitions(md, seq());
  assert.deepEqual(pairs(cards), [['Good', 'Pair']]);
  assert.deepEqual(skipped.map((s) => [s.line, s.reason]), [[1, 'missing-side'], [2, 'missing-side'], [3, 'ambiguous'], [5, 'too-long']]);
  assert.ok(skipped.every((s) => s.text.length <= 83));
});

test('an identical pair appears once; the same term with a different definition is kept', () => {
  const { cards, skipped } = parseTermDefinitions('Cell :: Unit of life\nCell :: Unit of life\nCell :: Basic unit\n', seq());
  assert.deepEqual(pairs(cards), [['Cell', 'Unit of life'], ['Cell', 'Basic unit']]);
  assert.deepEqual(skipped.map((s) => [s.line, s.reason]), [[2, 'duplicate']]);
});

test('two-column Markdown tables become cards; the header row and alignment row are not cards', () => {
  const md = '| Organelle | Function |\n| :--- | ---: |\n| Mitochondria | Makes ATP |\n| Nucleus | Stores DNA |\n';
  const { cards, skipped } = parseTable(md, seq());
  assert.deepEqual(pairs(cards), [['Mitochondria', 'Makes ATP'], ['Nucleus', 'Stores DNA']]);
  assert.ok(cards.every((c) => c.source === 'table'));
  assert.deepEqual(cards.map((c) => c.line), [3, 4]);
  assert.deepEqual(skipped, []);
});

test('tables without outer pipes, with escaped pipes, and several tables are all read', () => {
  const md = 'A | B\n--- | ---\nx \\| y | z\n\ntext between\n\n| H1 | H2 |\n|---|---|\n| one | two |\n';
  assert.deepEqual(pairs(parseTable(md, seq()).cards), [['x | y', 'z'], ['one', 'two']]);
});

test('table rows with an empty side, tables of other widths, and pipes in prose are skipped or ignored', () => {
  const md = '| T | D |\n|---|---|\n| filled | |\n| | only def |\n| ok | fine |\n\n| A | B | C |\n|---|---|---|\n| 1 | 2 | 3 |\n\nA sentence | with a stray pipe.\n';
  const { cards, skipped } = parseTable(md, seq());
  assert.deepEqual(pairs(cards), [['ok', 'fine']]);
  assert.deepEqual(skipped.map((s) => [s.line, s.reason]), [[3, 'missing-side'], [4, 'missing-side'], [7, 'unsupported-table']]);
});

test('table lines inside code fences are ignored', () => {
  assert.deepEqual(parseTable('```\n| a | b |\n|---|---|\n| 1 | 2 |\n```\n', seq()), { cards: [], skipped: [] });
});

test('both kinds are merged in document order with unique ids and combined skip reports', () => {
  const md = 'Alpha :: First\n\n| T | D |\n|---|---|\n| Beta | Second |\n\nGamma :: Third\nBroken ::\n';
  const { cards, skipped } = buildDrafts(md, seq());
  assert.deepEqual(pairs(cards), [['Alpha', 'First'], ['Beta', 'Second'], ['Gamma', 'Third']]);
  assert.equal(new Set(cards.map((c) => c.id)).size, 3);
  assert.deepEqual(skipped.map((s) => s.line), [8]);
});

test('a cloze hides only the selected text in its own line and keeps the answer', () => {
  const text = 'Intro line\n- The mitochondria produce ATP for the cell.\nOutro';
  const start = text.indexOf('mitochondria');
  const out = clozeFromSelection(text, { start, end: start + 'mitochondria'.length }, seq());
  assert.deepEqual(out.error, undefined);
  assert.deepEqual([out.card.front, out.card.back, out.card.source, out.card.line], ['The [...] produce ATP for the cell.', 'mitochondria', 'cloze', 2]);
});

test('only the selected occurrence is hidden, and surrounding spaces in the selection are ignored', () => {
  const text = 'ATP is made; ATP powers the cell.';
  const second = text.lastIndexOf('ATP');
  const out = clozeFromSelection(text, { start: second - 1, end: second + 3 }, seq());
  assert.equal(out.card.front, 'ATP is made; [...] powers the cell.');
  assert.equal(out.card.back, 'ATP');
});

test('unusable selections are refused with a reason instead of producing a card', () => {
  const text = 'One line here.\nSecond line here.';
  const err = (sel) => clozeFromSelection(text, sel, seq()).error;
  assert.equal(err({ start: 3, end: 3 }), 'empty-selection');
  assert.equal(err({ start: 0, end: 4 }) === undefined, true);
  assert.equal(err({ start: 3, end: 4 }), 'empty-selection', 'whitespace only');
  assert.equal(err({ start: 5, end: 20 }), 'selection-spans-lines');
  assert.equal(err({ start: 0, end: 14 }), 'no-context', 'the whole line leaves nothing to show');
  assert.equal(err({ start: -1, end: 4 }), 'invalid-selection');
  assert.equal(err({ start: 2, end: 999 }), 'invalid-selection');
  assert.equal(err({ start: 8, end: 2 }), 'invalid-selection');
});

test('accepted drafts become flashcards that pass the same checks as hand-written sets, and unticked ones are left out', () => {
  const { cards } = buildDrafts('A :: one\nB :: two\nC :: three\n', seq());
  const chosen = draftsToCards(cards.map((c, i) => ({ ...c, accepted: i !== 1 })));
  assert.deepEqual(chosen.map((c) => [c.front, c.back]), [['A', 'one'], ['C', 'three']]);
  assert.deepEqual(Object.keys(chosen[0]).sort(), ['back', 'front', 'id']);
  assert.equal(normalizeFlashcardSet('Set', chosen).cards.length, 2);
  assert.throws(() => normalizeFlashcardSet('Set', draftsToCards(cards.map((c) => ({ ...c, front: ' ', accepted: true })))), { code: 'INVALID_FLASHCARD_SET' });
});
