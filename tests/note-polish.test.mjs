import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { noteStats } from '../features/desk/noteStats.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('noteStats: words, reading minutes (at least 1 once there is text), and headings', () => {
  assert.deepEqual(noteStats(''), { words: 0, minutes: 0, headings: 0 })
  assert.deepEqual(noteStats('# Cells\n\nCells are the **basic** unit of life.'), { words: 8, minutes: 1, headings: 1 })
  const long = Array.from({ length: 450 }, () => 'word').join(' ')
  assert.equal(noteStats(long).minutes, 2)
  assert.equal(noteStats('## A\n### B\nnot # a heading').headings, 2)
})

test('the note card has a grouped toolbar, a footer with live stats, and a starter hint while empty', () => {
  const editor = read('features/desk/components/MarkdownNoteEditor.tsx')
  assert.match(editor, /noteStats\(/)
  assert.match(editor, /aria-label="Note statistics"/)
  assert.match(editor, /min read/)
  assert.match(editor, /role="toolbar"[^>]*\n?[^>]*rounded-full|rounded-full[^"]*"[\s\S]{0,200}role="toolbar"|role="toolbar"[\s\S]{0,300}rounded-full/)
  assert.match(editor, /Term :: Definition/)
  assert.match(editor, /min-h-\[calc\(100vh-/)
})

test('the backup panel can sit bare inside a study tools card, without a box in a box', () => {
  const backup = read('features/desk/components/NoteBackupControls.tsx')
  assert.match(backup, /bare\?: boolean/)
  assert.match(read('features/desk/components/NoteWorkspaceController.tsx'), /<NoteBackupControls[^>]*\bbare\b/)
})
