'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { browserTransferDeps, deleteTransfer, downloadTransfer, listTransfers, TransferClientError, type TransferSummary } from '../transfer/transferClient';
import { describeTransfer, expiryText } from '../transfer/transferRules';

import { PILL_SECONDARY as button } from '@/components/ds/buttons';

/** Lists what is waiting in the learner's account and downloads one on request. Nothing is fetched until the learner asks. */
export function TransferInboxPanel({ onDownloaded, importedId }: {
  onDownloaded: (blob: Blob, fileName: string, transferId: string) => void;
  /** The transfer whose import just finished successfully; its row offers to delete it. */
  importedId: string | null;
}) {
  const controller = useRef<AbortController | null>(null);
  const [items, setItems] = useState<TransferSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<{ id: string; done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  const fail = (failure: unknown) => setError({
    code: failure instanceof TransferClientError ? failure.code : 'ERROR',
    message: failure instanceof Error ? failure.message : 'Something went wrong. Your Library is unchanged.',
  });

  const fetchList = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try { setItems(await listTransfers(browserTransferDeps())); }
    catch (failure) { setItems(null); fail(failure); }
    finally { setLoading(false); }
  };

  const download = async (item: TransferSummary) => {
    const abort = new AbortController();
    controller.current = abort;
    setError(null);
    setMessage(null);
    setDownloading({ id: item.id, done: 0, total: item.sizeBytes });
    try {
      const { blob, fileName } = await downloadTransfer(item.id, browserTransferDeps(), {
        signal: abort.signal, onProgress: (done, total) => setDownloading({ id: item.id, done, total }),
      });
      onDownloaded(blob, fileName, item.id);
    } catch (failure) { fail(failure); }
    finally { controller.current = null; setDownloading(null); }
  };

  const remove = async (item: TransferSummary) => {
    setError(null);
    try {
      await deleteTransfer(item.id, browserTransferDeps());
      setItems((current) => (current ? current.filter((entry) => entry.id !== item.id) : current));
      setMessage('Deleted from your account.');
    } catch (failure) { fail(failure); }
  };

  return (
    <section aria-label="Fetch from my account" className="flex flex-col gap-3 [&>button]:self-start [&>button]:mt-auto rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-sm text-[var(--ux-ink)]">
      <div className="flex flex-col gap-1">
        <h3 className="m-0 text-sm font-semibold text-[var(--ux-ink)]">Packages waiting in your account</h3>
        <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">Check for packages you sent from your other device. Nothing is downloaded until you choose one.</p>
      </div>
      <button type="button" className={button} onClick={() => void fetchList()} disabled={loading || downloading !== null}>{loading ? 'Looking…' : 'Fetch from my account'}</button>
      {items && items.length === 0 && <p role="status" className="m-0 text-xs text-[var(--ux-muted)]">Nothing is waiting in your account.</p>}
      {items && items.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Packages in your account">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 rounded-xl bg-[var(--ux-canvas)] p-3">
              <p className="m-0 font-medium text-[var(--ux-ink)]">{item.fileName}</p>
              <p className="m-0 text-xs text-[var(--ux-muted)]">{describeTransfer(item)} · {expiryText(item.expiresAt, new Date())}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={() => void download(item)} disabled={downloading !== null}>Download and preview</button>
                <button type="button" className={button} onClick={() => void remove(item)} disabled={downloading !== null}>{importedId === item.id ? 'Delete from my account' : 'Delete now'}</button>
              </div>
              {downloading?.id === item.id && (
                <div className="flex flex-col gap-2 [&>button]:self-start">
                  <div role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={downloading.total} aria-valuenow={downloading.done} className="h-2 w-full overflow-hidden rounded-full bg-[var(--ux-canvas)]">
                    <div className="h-full bg-[var(--ux-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${downloading.total ? (downloading.done / downloading.total) * 100 : 0}%` }} />
                  </div>
                  <button type="button" className={button} onClick={() => controller.current?.abort()}>Cancel</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite" className="empty:-mt-3">{message && <p role="status" className="m-0">{message}</p>}</div>
      {error && (
        <p role="alert" className="m-0 text-red-700">
          {error.code === 'UNAUTHENTICATED' ? <>You are not signed in. Open the <Link href="/" prefetch={false} className="font-medium underline">home page</Link>, press Sign In, then come back and try again.</> : error.message}
        </p>
      )}
    </section>
  );
}
