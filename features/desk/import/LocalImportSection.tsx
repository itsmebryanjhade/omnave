'use client';

import React, { useState } from 'react';
import { NON_RETRYABLE_IMPORT_CODES } from './importErrors';
import type { ImportService } from './useImportService';
import type { ImportStorage } from './importService';
import type { NoteSource } from '../types';

const secondary = 'inline-flex min-h-[44px] items-center rounded-lg border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 text-xs font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:opacity-60';
const primary = 'inline-flex min-h-[44px] items-center rounded-lg bg-[var(--ux-brand)] px-3 text-xs font-semibold text-white hover:bg-[var(--ux-brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:opacity-60';

/** Status of an imported document on this device: converting, ready, interrupted or needing attention. */
export function LocalImportSection({ note, workspaceId, imports, service, onChanged }: {
  note: NoteSource;
  workspaceId: string;
  imports: ImportStorage;
  service: ImportService;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = note.conversionStatus;
  const running = service.isRunning(workspaceId);
  const converting = (status === 'pending' || status === 'processing') && running;
  // A page reload or closed tab stops the converter, leaving the stored state behind; offer to continue from the original.
  const interrupted = (status === 'pending' || status === 'processing') && !running;
  const failed = status === 'failed';
  const canRetry = interrupted || (failed && !NON_RETRYABLE_IMPORT_CODES.has(note.conversionErrorCode ?? ''));

  const title = status === 'completed' ? 'Ready to edit' : converting ? 'Converting on this device' : interrupted ? 'Conversion was interrupted' : 'Needs attention';
  const text = status === 'completed'
    ? 'Edit the Markdown copy below. Your original file stays unchanged on this device.'
    : converting ? 'Your original is saved on this device. Conversion uses no AI and no credits, and nothing is uploaded.'
      : interrupted ? 'Your original is saved. Retry to convert it again.'
        : note.conversionMessage ?? 'This file could not be converted. Your original is kept.';

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await action(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Something went wrong. Your original is kept.'); } finally { setBusy(false); }
  };

  const download = () => run(async () => {
    const original = await imports.getOriginal(workspaceId);
    if (!original) throw new Error('The original file could not be found on this device.');
    const url = URL.createObjectURL(original.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = original.fileName;
    link.click();
    URL.revokeObjectURL(url);
  });

  return (
    <section
      role={failed ? 'alert' : 'status'}
      aria-live="polite"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${failed || interrupted ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)]'}`}
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 break-words text-xs leading-5">{text}</p>
        {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={() => void download()}>Download original</button>
        {converting && <button type="button" className={secondary} onClick={() => service.cancel(workspaceId)}>Cancel</button>}
        {canRetry && (
          <button type="button" className={primary} disabled={busy} onClick={() => void run(async () => { await service.retry(workspaceId); onChanged(); })}>
            {failed ? 'Retry conversion' : 'Continue conversion'}
          </button>
        )}
      </div>
    </section>
  );
}
