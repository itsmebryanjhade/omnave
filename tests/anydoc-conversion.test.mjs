import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AnyDocConversionError,
  convertUploadToMarkdown,
  getConversionDiagnostic,
} from '../features/desk/server/anydocConversion.ts';

test('converts CSV files to Markdown tables', async () => {
  const markdown = await convertUploadToMarkdown(
    Buffer.from('Term,Meaning\nATP,Cellular energy\n'),
    'terms.csv',
  );

  assert.match(markdown, /Term/);
  assert.match(markdown, /ATP/);
  assert.match(markdown, /Cellular energy/);
  assert.match(markdown, /\|/);
});

test('keeps UTF-8 text and Markdown editable without conversion', async () => {
  const content = '\uFEFF# Class notes\n\nKeep this **formatting**.';

  assert.equal(
    await convertUploadToMarkdown(Buffer.from(content), 'notes.md'),
    '# Class notes\n\nKeep this **formatting**.',
  );
  assert.equal(
    await convertUploadToMarkdown(Buffer.from('Plain text\nsecond line'), 'notes.txt'),
    'Plain text\nsecond line',
  );
});

test('rejects unsupported extensions and mismatched document signatures', async () => {
  await assert.rejects(
    convertUploadToMarkdown(Buffer.from('content'), 'archive.zip'),
    (error) => error instanceof AnyDocConversionError && error.code === 'unsupported',
  );
  await assert.rejects(
    convertUploadToMarkdown(Buffer.from('Term,Meaning\nATP,Energy\n'), 'slides.pptx'),
    (error) => error instanceof AnyDocConversionError && error.code === 'unsupported',
  );
});

test('rejects empty and invalid UTF-8 text instead of saving misleading Markdown', async () => {
  await assert.rejects(
    convertUploadToMarkdown(Buffer.alloc(0), 'empty.txt'),
    (error) => error instanceof AnyDocConversionError && error.code === 'malformed',
  );
  await assert.rejects(
    convertUploadToMarkdown(Buffer.from([0xc3, 0x28]), 'broken.txt'),
    (error) => error instanceof AnyDocConversionError && error.code === 'malformed',
  );
});

test('maps AnyDoc OCR, encryption, malformed, and resource-limit errors to safe diagnostics', () => {
  assert.deepEqual(getConversionDiagnostic({ code: 'needsOcr' }), {
    code: 'needs_ocr',
    message: 'This file appears to contain scanned pages. OCR is not available yet.',
  });
  assert.equal(getConversionDiagnostic({ code: 'encrypted' }).code, 'encrypted');
  assert.equal(getConversionDiagnostic({ code: 'malformed' }).code, 'malformed');
  assert.equal(getConversionDiagnostic({ code: 'resourceLimit' }).code, 'resource_limit');
  assert.equal(getConversionDiagnostic(new Error('private parser detail')).code, 'conversion_failed');
  assert.doesNotMatch(getConversionDiagnostic(new Error('private parser detail')).message, /private parser detail/);
});
