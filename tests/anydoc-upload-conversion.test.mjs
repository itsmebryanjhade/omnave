import assert from 'node:assert/strict';
import test from 'node:test';
import { convertUploadToMarkdown, getConversionDiagnostic } from '../features/desk/server/anydocConversion.ts';
import { processUploadedSource } from '../features/desk/server/uploadConversionService.ts';

const USER_ID = '11111111-1111-4111-a111-111111111111';
const SOURCE_ID = '22222222-2222-4222-a222-222222222222';
const IDEMPOTENCY_KEY = '33333333-3333-4333-a333-333333333333';

function createFixture(overrides = {}) {
  const original = Buffer.from('Term,Meaning\nATP,Cellular energy\n');
  const source = {
    id: SOURCE_ID,
    user_id: USER_ID,
    source_type: 'upload',
    conversion_status: 'pending',
    original_file_name: 'terms.csv',
    original_file_path: `${USER_ID}/${IDEMPOTENCY_KEY}/source.csv`,
    original_file_size: original.byteLength,
    upload_idempotency_key: IDEMPOTENCY_KEY,
    version: 1,
    file_metadata: { keep: 'metadata' },
    ...overrides,
  };
  const calls = { lookups: [], downloads: [], failures: [], completions: 0 };
  const repository = {
    getSource: async (sourceId, userId) => {
      calls.lookups.push({ sourceId, userId });
      return source.id === sourceId && source.user_id === userId ? source : null;
    },
    markProcessing: async () => {
      if (source.conversion_status !== 'pending') return false;
      source.conversion_status = 'processing';
      return true;
    },
    download: async (path) => {
      calls.downloads.push(path);
      return original;
    },
    complete: async (_currentSource, markdown) => {
      if (source.conversion_status !== 'processing' || source.version !== 1) return false;
      source.markdown = markdown;
      source.conversion_status = 'completed';
      calls.completions += 1;
      return true;
    },
    fail: async (_currentSource, diagnostic) => {
      source.conversion_status = 'failed';
      calls.failures.push(diagnostic);
    },
  };

  return { original, source, calls, repository };
}

function process(fixture, convert = convertUploadToMarkdown) {
  return processUploadedSource(SOURCE_ID, USER_ID, fixture.repository, convert, getConversionDiagnostic);
}

test('converts an owner-scoped uploaded source, saves Markdown, and leaves its original untouched', async () => {
  const fixture = createFixture();

  const result = await process(fixture);

  assert.deepEqual(result, { status: 'completed' });
  assert.equal(fixture.source.conversion_status, 'completed');
  assert.match(fixture.source.markdown, /Cellular energy/);
  assert.equal(fixture.source.version, 1);
  assert.deepEqual(fixture.original, Buffer.from('Term,Meaning\nATP,Cellular energy\n'));
  assert.deepEqual(fixture.calls.lookups, [{ sourceId: SOURCE_ID, userId: USER_ID }]);
});

test('does not re-download or reconvert a source after successful completion', async () => {
  const fixture = createFixture({ conversion_status: 'completed' });

  const result = await process(fixture);

  assert.deepEqual(result, { status: 'completed' });
  assert.equal(fixture.calls.downloads.length, 0);
  assert.equal(fixture.calls.completions, 0);
});

test('does not disclose or process a source that is not owned by the event user', async () => {
  const fixture = createFixture({ user_id: '44444444-4444-4444-a444-444444444444' });

  const result = await process(fixture);

  assert.deepEqual(result, { status: 'missing' });
  assert.equal(fixture.calls.downloads.length, 0);
  assert.equal(fixture.calls.completions, 0);
});

test('marks unreadable and oversized originals as failed without overwriting the original', async () => {
  const tooLarge = createFixture({ original_file_size: 52_428_801 });

  const result = await process(tooLarge);

  assert.deepEqual(result, { status: 'failed', code: 'resource_limit' });
  assert.equal(tooLarge.source.conversion_status, 'failed');
  assert.equal(tooLarge.calls.downloads.length, 0);
  assert.equal(tooLarge.calls.failures[0].code, 'resource_limit');

  const wrongPath = createFixture({ original_file_path: 'other-user/source.csv' });
  const pathResult = await process(wrongPath);
  assert.deepEqual(pathResult, { status: 'failed', code: 'malformed' });
  assert.equal(wrongPath.calls.downloads.length, 0);
});

test('stores an OCR-required diagnostic for a scanned PDF and safely propagates transient errors for retries', async () => {
  const scannedPdf = createFixture({
    original_file_name: 'scan.pdf',
    original_file_path: `${USER_ID}/${IDEMPOTENCY_KEY}/source.pdf`,
    original_file_type: 'application/pdf',
    original_file_size: 4,
  });
  scannedPdf.repository.download = async () => Buffer.from('%PDF');
  const result = await process(scannedPdf, async () => {
    const error = new Error('secret parser detail');
    error.code = 'needsOcr';
    throw error;
  });

  assert.deepEqual(result, { status: 'failed', code: 'needs_ocr' });
  assert.equal(scannedPdf.calls.failures[0].code, 'needs_ocr');
  assert.doesNotMatch(scannedPdf.calls.failures[0].message, /secret parser detail/);

  const transient = createFixture();
  transient.repository.download = async () => { throw new Error('storage unavailable'); };
  await assert.rejects(
    process(transient),
    /storage unavailable/,
  );
  assert.equal(transient.calls.failures.length, 0);
});
