'use client';

import React, { useRef, useState } from 'react';
import { browserTransferDeps, sendTransfer, type TransferSummary } from '../transfer/transferClient';
import { expiryText, formatSize, TRANSFER_NOTICE } from '../transfer/transferRules';

import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';

/** Sends the file the learner just exported to their own account, after a confirm that says exactly what that means. */
export function TransferSendPanel({ exported }: { exported: { blob: Blob; fileName: string } | null }) {
  const controller = useRef<AbortController | null>(null);
  const [step, setStep] = useState<'idle' | 'confirm' | 'sending'>('idle');
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [sent, setSent] = useState<TransferSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const confirmSend = async () => {
    if (!exported) return;
    const abort = new AbortController();
    controller.current = abort;
    setStep('sending');
    setError(null);
    setSent(null);
    setProgress({ done: 0, total: exported.blob.size });
    try {
      setSent(await sendTransfer(exported.blob, exported.fileName, browserTransferDeps(), { signal: abort.signal, onProgress: (done, total) => setProgress({ done, total }) }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Sending failed. Nothing was kept in your account.');
    } finally {
      controller.current = null;
      setStep('idle');
    }
  };

  return (
    <section aria-label="Send to my account" className="flex flex-col gap-3 [&>button]:self-start [&>button]:mt-auto rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-sm text-[var(--ux-ink)]">
      <div className="flex flex-col gap-1">
        <h3 className="m-0 text-sm font-semibold text-[var(--ux-ink)]">Send the file you just exported</h3>
        {!exported && <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">Export your selected items first (Select items to export), then send that file here.</p>}
        {exported && step === 'idle' && <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{exported.fileName} · {formatSize(exported.blob.size)}</p>}
      </div>
      {step === 'idle' && <button type="button" className={primary} disabled={!exported} onClick={() => setStep('confirm')}>Send to my account</button>}
      {step === 'confirm' && exported && (
        <div className="flex flex-col gap-2 [&>button]:self-start">
          <p className="m-0 font-medium text-[var(--ux-ink)]">Send {exported.fileName} ({formatSize(exported.blob.size)}) to your account?</p>
          <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{TRANSFER_NOTICE}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => void confirmSend()}>Send now</button>
            <button type="button" className={button} onClick={() => setStep('idle')}>Cancel</button>
          </div>
        </div>
      )}
      {step === 'sending' && (
        <div className="flex flex-col gap-2 [&>button]:self-start">
          <p role="status" className="m-0">Sending…</p>
          <div role="progressbar" aria-label="Sending progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} className="h-2 w-full overflow-hidden rounded-full bg-[var(--ux-canvas)]">
            <div className="h-full bg-[var(--ux-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
          </div>
          <button type="button" className={button} onClick={() => controller.current?.abort()}>Cancel</button>
        </div>
      )}
      {sent && <p role="status" className="m-0">Sent. It is in your account now. {expiryText(sent.expiresAt, new Date())}. Open Study Desk on your other device, sign in, and fetch it.</p>}
      {error && <p role="alert" className="m-0 text-red-700">{error}</p>}
    </section>
  );
}
