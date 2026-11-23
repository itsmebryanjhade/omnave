// Main-thread side of local document conversion. One worker converts one file at a time; cancelling stops it for
// good and the next conversion starts a fresh worker, so a cancelled or crashed conversion never affects later ones.

export interface ConversionSuccess { markdown: string; ms: number; wasmBytes: number }

/** What a failed conversion looks like; pass it to `classifyConversionError`. */
export interface ConversionFailure { code: string; message: string; pages?: number[]; pageCount?: number }

export class ConversionCancelled extends Error {
  constructor() {
    super('Conversion cancelled');
    this.name = 'AbortError';
  }
}

type Reply = ({ id: number; ok: true } & ConversionSuccess) | ({ id: number; ok: false } & ConversionFailure);

export class LocalConverter {
  private worker: Worker | null = null;
  private nextId = 0;
  private pending = new Map<number, { resolve: (value: ConversionSuccess) => void; reject: (error: unknown) => void }>();

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./convertWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<Reply>) => {
      const reply = event.data;
      const waiting = this.pending.get(reply.id);
      if (!waiting) return;
      this.pending.delete(reply.id);
      if (reply.ok) waiting.resolve({ markdown: reply.markdown, ms: reply.ms, wasmBytes: reply.wasmBytes });
      else waiting.reject({ code: reply.code, message: reply.message, pages: reply.pages, pageCount: reply.pageCount } satisfies ConversionFailure);
    };
    worker.onerror = (event) => this.failAll({ code: 'worker-error', message: event.message || 'The converter stopped unexpectedly.' });
    this.worker = worker;
    return worker;
  }

  private failAll(error: unknown) {
    for (const waiting of this.pending.values()) waiting.reject(error);
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }

  /** The file bytes are transferred to the worker, so pass a buffer you do not need again. */
  convert(bytes: ArrayBuffer, format?: string): Promise<ConversionSuccess> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      try {
        this.ensureWorker().postMessage({ id, bytes, format }, [bytes]);
      } catch (error) {
        this.pending.delete(id);
        reject({ code: 'worker-error', message: error instanceof Error ? error.message : String(error) } satisfies ConversionFailure);
      }
    });
  }

  /** Stops the running conversion immediately. */
  cancel() {
    this.failAll(new ConversionCancelled());
  }

  dispose() {
    this.cancel();
  }
}
