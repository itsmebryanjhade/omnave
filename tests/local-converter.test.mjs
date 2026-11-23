import assert from 'node:assert/strict';
import test from 'node:test';
import { ConversionCancelled, LocalConverter } from '../features/desk/import/localConverter.ts';

function installFakeWorker() {
  const workers = [];
  globalThis.Worker = class FakeWorker {
    constructor(url, options) {
      this.url = String(url);
      this.options = options;
      this.sent = [];
      this.terminated = false;
      workers.push(this);
    }
    postMessage(message, transfer) { this.sent.push({ message, transfer }); }
    terminate() { this.terminated = true; }
    reply(data) { this.onmessage({ data }); }
  };
  return workers;
}

test('a conversion is sent to a module worker with the bytes transferred, and resolves from the matching reply', async () => {
  const workers = installFakeWorker();
  const converter = new LocalConverter();
  const bytes = new ArrayBuffer(8);
  const pending = converter.convert(bytes, 'docx');
  const [worker] = workers;
  assert.match(worker.url, /convertWorker\.ts$/);
  assert.equal(worker.options.type, 'module');
  assert.deepEqual(worker.sent[0].transfer, [bytes]);
  assert.equal(worker.sent[0].message.format, 'docx');
  worker.reply({ id: worker.sent[0].message.id, ok: true, markdown: '# Hi', ms: 5, wasmBytes: 1024 });
  assert.deepEqual(await pending, { markdown: '# Hi', ms: 5, wasmBytes: 1024 });
});

test('a failed conversion rejects with the converter code and detail, leaving the worker usable', async () => {
  const workers = installFakeWorker();
  const converter = new LocalConverter();
  const first = converter.convert(new ArrayBuffer(1));
  workers[0].reply({ id: workers[0].sent[0].message.id, ok: false, code: 'needsOcr', message: 'page 1 needs OCR', pages: [1], pageCount: 1 });
  await assert.rejects(first, { code: 'needsOcr', pages: [1], pageCount: 1 });
  assert.equal(workers[0].terminated, false);
  const second = converter.convert(new ArrayBuffer(1));
  assert.equal(workers.length, 1, 'the same worker handles the next file');
  workers[0].reply({ id: workers[0].sent[1].message.id, ok: true, markdown: 'ok', ms: 1, wasmBytes: 1 });
  assert.equal((await second).markdown, 'ok');
});

test('cancelling stops the worker for good, rejects the running conversion, and the next file gets a fresh worker', async () => {
  const workers = installFakeWorker();
  const converter = new LocalConverter();
  const running = converter.convert(new ArrayBuffer(1));
  converter.cancel();
  await assert.rejects(running, (error) => error instanceof ConversionCancelled && error.name === 'AbortError');
  assert.equal(workers[0].terminated, true);
  // A late reply from the stopped worker must not resolve anything.
  workers[0].reply({ id: 0, ok: true, markdown: 'late', ms: 1, wasmBytes: 1 });
  const next = converter.convert(new ArrayBuffer(1));
  assert.equal(workers.length, 2);
  workers[1].reply({ id: workers[1].sent[0].message.id, ok: true, markdown: 'fresh', ms: 1, wasmBytes: 1 });
  assert.equal((await next).markdown, 'fresh');
});

test('a crashed worker fails the running conversion and is replaced for the next one', async () => {
  const workers = installFakeWorker();
  const converter = new LocalConverter();
  const running = converter.convert(new ArrayBuffer(1));
  workers[0].onerror({ message: 'out of memory' });
  await assert.rejects(running, { code: 'worker-error', message: 'out of memory' });
  assert.equal(workers[0].terminated, true);
  void converter.convert(new ArrayBuffer(1));
  assert.equal(workers.length, 2);
});

test('failing to start a worker rejects instead of hanging', async () => {
  globalThis.Worker = class { constructor() { throw new Error('Workers are blocked'); } };
  const converter = new LocalConverter();
  await assert.rejects(converter.convert(new ArrayBuffer(1)), { code: 'worker-error', message: 'Workers are blocked' });
});
