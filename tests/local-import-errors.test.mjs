import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyConversionError } from '../features/desk/import/importErrors.ts';

const classify = (error, name = 'lecture.docx') => classifyConversionError(error, name);

test('scanned pages are reported as needing OCR, with the page numbers', () => {
  const out = classify({ code: 'needsOcr', message: 'page 1 of 3 needs OCR', pages: [1, 3], pageCount: 3 }, 'scan.pdf');
  assert.equal(out.status, 'needs-ocr');
  assert.match(out.message, /scanned/i);
  assert.match(out.message, /pages 1, 3/);
  assert.equal(out.canRetry, false);
  assert.equal(out.detail, 'page 1 of 3 needs OCR');
});

test('a single scanned page is worded in the singular', () => {
  assert.match(classify({ code: 'needsOcr', pages: [2], pageCount: 4 }, 'a.pdf').message, /page 2\b/);
});

test('encrypted, damaged and too-complex files get specific guidance', () => {
  assert.equal(classify({ code: 'encrypted' }).status, 'encrypted');
  assert.match(classify({ code: 'encrypted' }).message, /password/i);
  assert.equal(classify({ code: 'malformed' }).status, 'corrupt');
  assert.equal(classify({ code: 'missingPart' }).status, 'corrupt');
  assert.equal(classify({ code: 'resourceLimit' }).status, 'too-complex');
  for (const code of ['encrypted', 'malformed', 'missingPart', 'resourceLimit']) assert.equal(classify({ code }).canRetry, false, code);
});

test('unrecognized content in a file named like an Office or PDF document means a damaged file, not an unsupported type', () => {
  const unrecognized = { code: 'unsupported', message: 'unsupported input: unrecognized file content: name the format explicitly' };
  for (const name of ['a.docx', 'a.PPTX', 'a.xlsx', 'a.odt', 'a.epub', 'a.pdf']) assert.equal(classify(unrecognized, name).status, 'corrupt', name);
  assert.equal(classify(unrecognized, 'a.bin').status, 'unsupported');
  assert.equal(classify(unrecognized, 'no-extension').status, 'unsupported');
  assert.equal(classify({ code: 'unsupported', message: 'something else' }, 'a.docx').status, 'unsupported');
});

test('unknown failures such as a crashed worker or out-of-memory can be retried', () => {
  for (const error of [{}, { message: 'boom' }, { code: 'weird' }, new RangeError('WebAssembly.Memory(): could not allocate memory'), null, undefined, 'text']) {
    const out = classify(error);
    assert.equal(out.status, 'failed', String(error));
    assert.equal(out.canRetry, true);
    assert.ok(out.message.length > 10);
  }
});

test('the original file is always mentioned as kept, and internal detail never replaces the user message', () => {
  for (const code of ['needsOcr', 'encrypted', 'malformed', 'missingPart', 'resourceLimit', 'unsupported', undefined]) {
    const out = classify({ code, message: 'INTERNAL panic at src/lib.rs:12' });
    assert.match(out.message, /original/i, String(code));
    assert.doesNotMatch(out.message, /INTERNAL|lib\.rs/);
  }
});
