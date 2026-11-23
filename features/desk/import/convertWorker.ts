import init, { toMarkdownBytes } from '@firecrawl/anydoc-wasm';

// Runs the document converter off the main thread. The conversion call is synchronous, so a large file blocks this
// worker but never the page. The only request is loading the bundled .wasm file once.

interface Request { id: number; bytes: ArrayBuffer; format?: string }
interface WorkerScope {
  onmessage: ((event: { data: Request }) => void) | null;
  postMessage(message: unknown): void;
}
const scope = self as unknown as WorkerScope;

let ready: Promise<{ memory: WebAssembly.Memory }> | null = null;
const start = () => (ready ??= init() as Promise<{ memory: WebAssembly.Memory }>);

scope.onmessage = async ({ data }) => {
  const { id, bytes, format } = data;
  let wasm: { memory: WebAssembly.Memory };
  try {
    wasm = await start();
  } catch (error: unknown) {
    ready = null; // let the next request try to load the module again
    scope.postMessage({ id, ok: false, code: 'init-failed', message: error instanceof Error ? error.message : String(error) });
    return;
  }
  try {
    const started = performance.now();
    const markdown = toMarkdownBytes(new Uint8Array(bytes), format as never);
    scope.postMessage({ id, ok: true, markdown, ms: Math.round(performance.now() - started), wasmBytes: wasm.memory.buffer.byteLength });
  } catch (error: unknown) {
    const e = error as { code?: string; message?: string; pages?: number[]; pageCount?: number } | null;
    scope.postMessage({ id, ok: false, code: e?.code ?? 'worker-error', message: e?.message ?? String(error), pages: e?.pages, pageCount: e?.pageCount });
  }
};
