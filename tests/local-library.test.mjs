import assert from 'node:assert/strict';
import test from 'node:test';
import { SEARCH_TEXT_LIMIT, buildLocalLibraryEntries, normalizeSearchText, searchLocalLibrary } from '../features/desk/storage/localLibrary.ts';
import { formatLibraryRelationships } from '../features/library/model.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ws = (n, over = {}) => ({ id: id(n), title: `Workspace ${n}`, updatedAt: `2026-11-${String(10 + n).padStart(2, '0')}T00:00:00.000Z`, lastOpenedTab: 'note', sourceType: 'note', note: { markdown: '' }, ...over });

const data = {
  workspaces: [
    ws(1, { title: 'Biología celular', note: { markdown: 'La mitocondria produce ATP.' } }),
    ws(2, { title: 'Chemistry', note: { markdown: 'Covalent bonds share electrons.' } }),
    ws(3, { title: 'Flash only', sourceType: null, lastOpenedTab: 'flashcards', note: null }),
    ws(4, { title: 'Quiz only', sourceType: null, lastOpenedTab: 'quiz', note: null }),
    ws(5, { title: 'Lecture.pdf', sourceType: 'upload', note: { markdown: 'Entropy always increases.' } }),
  ],
  flashcardSets: [{ workspaceId: id(3), cards: new Array(25).fill({}) }, { workspaceId: id(1), cards: new Array(3).fill({}) }],
  quizzes: [{ workspaceId: id(4) }, { workspaceId: id(1) }],
};
const entries = buildLocalLibraryEntries(data);
const titles = (items) => items.map((i) => i.title);

test('every stored workspace becomes one local item with its relationship counts', () => {
  const byTitle = Object.fromEntries(entries.map(({ item }) => [item.title, item]));
  assert.equal(entries.length, 5);
  assert.deepEqual([byTitle['Biología celular'].noteCount, byTitle['Biología celular'].flashcardCount, byTitle['Biología celular'].quizCount], [1, 3, 1]);
  assert.deepEqual([byTitle['Flash only'].noteCount, byTitle['Flash only'].flashcardCount], [0, 25]);
  assert.equal(byTitle['Quiz only'].quizCount, 1);
  assert.deepEqual([byTitle['Lecture.pdf'].noteCount, byTitle['Lecture.pdf'].documentCount], [0, 1]);
  assert.equal(byTitle['Chemistry'].kind, 'workspace');
  assert.equal(byTitle['Chemistry'].updatedAt, '2026-11-12T00:00:00.000Z');
  assert.deepEqual(formatLibraryRelationships(byTitle['Flash only']), ['25 cards']);
  assert.deepEqual(formatLibraryRelationships(byTitle['Biología celular']), ['1 note', '3 cards', '1 quiz']);
});

test('an empty library has no items', () => {
  assert.deepEqual(buildLocalLibraryEntries({ workspaces: [], flashcardSets: [], quizzes: [] }), []);
  assert.deepEqual(searchLocalLibrary([], { filter: 'all', query: 'x' }), []);
});

test('filters match the Library chips', () => {
  const run = (filter) => titles(searchLocalLibrary(entries, { filter, query: '' })).sort();
  assert.deepEqual(run('all').length, 5);
  assert.deepEqual(run('notes'), ['Biología celular', 'Chemistry']);
  assert.deepEqual(run('documents'), ['Lecture.pdf']);
  assert.deepEqual(run('flashcards'), ['Biología celular', 'Flash only']);
  assert.deepEqual(run('quizzes'), ['Biología celular', 'Quiz only']);
});

test('results are newest first with a stable tie-break', () => {
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: '' })), ['Lecture.pdf', 'Quiz only', 'Flash only', 'Chemistry', 'Biología celular']);
  const tied = buildLocalLibraryEntries({ workspaces: [ws(7, { updatedAt: 'T', title: 'B' }), ws(6, { updatedAt: 'T', title: 'A' })], flashcardSets: [], quizzes: [] });
  assert.deepEqual(titles(searchLocalLibrary(tied, { filter: 'all', query: '' })), ['A', 'B']);
});

test('search ignores case and diacritics and looks in titles and note text', () => {
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: 'BIOLOGIA' })), ['Biología celular']);
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: 'mitocondría' })), ['Biología celular']);
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: 'electrons' })), ['Chemistry']);
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: 'entropy' })), ['Lecture.pdf']);
  assert.deepEqual(searchLocalLibrary(entries, { filter: 'all', query: 'nothing matches this' }), []);
});

test('every word must match, in any order, and search combines with the filter', () => {
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'all', query: 'covalent chemistry' })), ['Chemistry']);
  assert.deepEqual(searchLocalLibrary(entries, { filter: 'all', query: 'covalent biologia' }), []);
  assert.deepEqual(titles(searchLocalLibrary(entries, { filter: 'documents', query: 'entropy' })), ['Lecture.pdf']);
  assert.deepEqual(searchLocalLibrary(entries, { filter: 'notes', query: 'entropy' }), []);
  assert.equal(searchLocalLibrary(entries, { filter: 'all', query: '   ' }).length, 5);
});

test('only the first part of a long note is searched', () => {
  const filler = 'a'.repeat(SEARCH_TEXT_LIMIT - 10);
  const long = buildLocalLibraryEntries({ workspaces: [ws(1, { note: { markdown: `${filler} early zzzlate` } })], flashcardSets: [], quizzes: [] });
  assert.equal(searchLocalLibrary(long, { filter: 'all', query: 'early' }).length, 1);
  assert.equal(searchLocalLibrary(long, { filter: 'all', query: 'zzzlate' }).length, 0);
});

test('search text normalization strips accents and case only', () => {
  assert.equal(normalizeSearchText('  Ñandú Éclair '), 'nandu eclair');
});
