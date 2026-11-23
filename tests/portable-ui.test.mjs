import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PORTABLE_NOTICE, checkPackageFile, describeExport, describeImportResult, exportButtonLabel, previewRows, pruneSelection, toggleSelection } from '../features/desk/portable/portableUi.ts';

test('selection toggles, keeps order, and forgets items that left the Library', () => {
  assert.deepEqual(toggleSelection([], 'a'), ['a']);
  assert.deepEqual(toggleSelection(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(pruneSelection(['a', 'b', 'c'], ['c', 'a']), ['a', 'c']);
});

test('the export button names how many items are selected', () => {
  assert.equal(exportButtonLabel(0), 'Export selected');
  assert.equal(exportButtonLabel(1), 'Export 1 selected');
  assert.equal(exportButtonLabel(12), 'Export 12 selected');
});

test('the unencrypted notice is plain and says where the file goes', () => {
  assert.match(PORTABLE_NOTICE, /not encrypted/i);
  assert.match(PORTABLE_NOTICE, /anyone/i);
});

test('an export result says what was saved and names every item left out and why', () => {
  const lines = describeExport({ fileName: 'omnave-2026-11-14.omnave', counts: { workspaces: 2, records: 3, originals: 1 }, skipped: [{ workspaceId: 'x', title: 'Scan', reason: 'needs-attention' }, { workspaceId: 'y', title: 'Big deck', reason: 'still-converting' }], missing: ['z'] });
  assert.match(lines[0], /2 items/);
  assert.match(lines[0], /omnave-2026-11-14\.omnave/);
  assert.ok(lines.some((line) => /Scan/.test(line) && /needs attention/.test(line)));
  assert.ok(lines.some((line) => /Big deck/.test(line) && /still converting/.test(line)));
  assert.ok(lines.some((line) => /no longer/.test(line)));
});

test('the import preview lists every item with its outcome in words', () => {
  const rows = previewRows({ workspaces: [
    { outcome: 'created', workspaceId: '1', sourceId: '1', workspace: { title: 'Biology' } },
    { outcome: 'unchanged', workspaceId: '2', sourceId: '2', workspace: { title: 'Chem' } },
    { outcome: 'conflict-copy', workspaceId: '3', sourceId: '4', workspace: { title: 'Bio (imported copy)' } },
  ] });
  assert.deepEqual(rows.map((row) => [row.title, row.label]), [['Biology', 'New'], ['Chem', 'Already here'], ['Bio (imported copy)', 'Kept as a copy']]);
});

test('files that are not packages, or are too large, are refused before anything is read', () => {
  assert.throws(() => checkPackageFile({ name: 'notes.pdf', size: 10 }), /\.omnave/);
  assert.throws(() => checkPackageFile({ name: 'a.omnave', size: 101 * 1024 * 1024 }), /100 MiB/);
  assert.throws(() => checkPackageFile({ name: 'a.omnave', size: 0 }), /empty/);
  assert.doesNotThrow(() => checkPackageFile({ name: 'A.OMNAVE', size: 5 }));
});

test('the import result tells what was stored, what failed and what was not stored', () => {
  const done = describeImportResult({ imported: 2, copies: 1, unchanged: 1, historyRecords: 3, failed: null, cancelled: false, notStored: [] });
  assert.match(done.join(' '), /Imported 2 new items/);
  assert.match(done.join(' '), /1 kept as a copy/);
  const failed = describeImportResult({ imported: 1, copies: 0, unchanged: 0, historyRecords: 0, failed: { title: 'Cards', error: { message: 'Device storage is full.' } }, cancelled: false, notStored: ['Quiz'] });
  assert.ok(failed.some((line) => /Cards/.test(line) && /storage is full/.test(line)));
  assert.ok(failed.some((line) => /Not stored/.test(line) && /Quiz/.test(line)));
  const cancelled = describeImportResult({ imported: 1, copies: 0, unchanged: 0, historyRecords: 0, failed: null, cancelled: true, notStored: ['Quiz'] });
  assert.match(cancelled.join(' '), /cancelled/i);
});

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('the Library offers selection with 44 px keyboard-reachable checkboxes and the portable controls', async () => {
  const view = await read('../features/desk/components/LocalLibraryView.tsx');
  assert.match(view, /type="checkbox"/);
  assert.match(view, /aria-label=\{`Select \$\{/);
  assert.match(view, /min-h-11/);
  assert.match(view, /PortableExportControls/);
  assert.match(view, /PortableImportPanel/);
  assert.match(view, /toggleSelection/);
});

test('export controls show the notice, a history checkbox on by default, download and share', async () => {
  const controls = await read('../features/desk/components/PortableExportControls.tsx');
  assert.match(controls, /PORTABLE_NOTICE/);
  assert.match(controls, /Include my study history/);
  assert.match(controls, /useState\(true\)/);
  assert.match(controls, /\.download = /);
  assert.match(controls, /canShare/);
  assert.match(controls, /role="status"/);
  assert.match(controls, /role="alert"/);
});

test('the import panel previews before it writes, shows progress with cancel, and reports the result', async () => {
  const panel = await read('../features/desk/components/PortableImportPanel.tsx');
  for (const needle of ['checkPackageFile', 'parsePackage', 'planImport', 'importPackage', 'AbortController', 'Cancel import', 'describeImportResult', 'previewRows', 'role="progressbar"', 'aria-label="Choose a study package file"']) {
    assert.ok(panel.includes(needle), `missing ${needle}`);
  }
  // Nothing is written before the learner confirms: the file handler plans only, the confirm button commits.
  const choose = panel.slice(panel.indexOf('const chooseFile'), panel.indexOf('const confirm'));
  assert.ok(!choose.includes('importPackage('), 'choosing a file must not write');
  assert.match(panel, /motion-reduce:/);
});
