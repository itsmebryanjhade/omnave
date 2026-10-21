import assert from 'node:assert/strict';
import test from 'node:test';
import { applyMarkdownCommand } from '../features/desk/markdown.ts';

test('bold command wraps selection or inserts placeholder', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'bold',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '****');
  assert.equal(empty.selectionStart, 2);
  assert.equal(empty.selectionEnd, 2);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'bold',
    text: 'hello world',
    selectionStart: 0,
    selectionEnd: 5,
  });
  assert.equal(nonEmpty.text, '**hello** world');
  assert.equal(nonEmpty.selectionStart, 2);
  assert.equal(nonEmpty.selectionEnd, 7);
});

test('italic command wraps selection or inserts placeholder', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'italic',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '**');
  assert.equal(empty.selectionStart, 1);
  assert.equal(empty.selectionEnd, 1);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'italic',
    text: 'hello world',
    selectionStart: 6,
    selectionEnd: 11,
  });
  assert.equal(nonEmpty.text, 'hello *world*');
  assert.equal(nonEmpty.selectionStart, 7);
  assert.equal(nonEmpty.selectionEnd, 12);
});

test('inline-code command wraps selection or inserts placeholder', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'code',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '``');
  assert.equal(empty.selectionStart, 1);
  assert.equal(empty.selectionEnd, 1);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'code',
    text: 'const x = 1;',
    selectionStart: 6,
    selectionEnd: 7,
  });
  assert.equal(nonEmpty.text, 'const `x` = 1;');
  assert.equal(nonEmpty.selectionStart, 7);
  assert.equal(nonEmpty.selectionEnd, 8);
});

test('heading command formats as heading', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'heading',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '## Heading');
  assert.equal(empty.selectionStart, 3);
  assert.equal(empty.selectionEnd, 10);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'heading',
    text: 'My Section',
    selectionStart: 0,
    selectionEnd: 10,
  });
  assert.equal(nonEmpty.text, '## My Section');
  assert.equal(nonEmpty.selectionStart, 3);
  assert.equal(nonEmpty.selectionEnd, 13);
});

test('unordered-list command formats as bullet list item', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'unordered-list',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '- List item');
  assert.equal(empty.selectionStart, 2);
  assert.equal(empty.selectionEnd, 11);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'unordered-list',
    text: 'First item',
    selectionStart: 0,
    selectionEnd: 10,
  });
  assert.equal(nonEmpty.text, '- First item');
  assert.equal(nonEmpty.selectionStart, 2);
  assert.equal(nonEmpty.selectionEnd, 12);
});

test('ordered-list command formats as numbered list item', () => {
  // Empty selection
  const empty = applyMarkdownCommand({
    command: 'ordered-list',
    text: '',
    selectionStart: 0,
    selectionEnd: 0,
  });
  assert.equal(empty.text, '1. List item');
  assert.equal(empty.selectionStart, 3);
  assert.equal(empty.selectionEnd, 12);

  // Non-empty selection
  const nonEmpty = applyMarkdownCommand({
    command: 'ordered-list',
    text: 'Step one',
    selectionStart: 0,
    selectionEnd: 8,
  });
  assert.equal(nonEmpty.text, '1. Step one');
  assert.equal(nonEmpty.selectionStart, 3);
  assert.equal(nonEmpty.selectionEnd, 11);
});
