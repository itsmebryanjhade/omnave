'use client';

import React, { useState } from 'react';
import { describeExport, exportButtonLabel, PORTABLE_NOTICE } from '../portable/portableUi';
import type { LocalPortableStorage } from '../storage/localStudy';

import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';

/** Exports the selected Library items as one study package file, from their last saved data. */
export function PortableExportControls({ portable, selected, onExported }: {
  portable: LocalPortableStorage;
  selected: string[];
  onExported?: (result: { blob: Blob; fileName: string }) => void;
}) {
  const [history, setHistory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [shareable, setShareable] = useState<File | null>(null);

  const exportSelected = async () => {
    setBusy(true);
    setError(null);
    setLines([]);
    setShareable(null);
    try {
      const result = await portable.exportWorkspaces(selected, { includeHistory: history });
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setLines(describeExport(result));
      onExported?.({ blob: result.blob, fileName: result.fileName });
      const file = new File([result.blob], result.fileName, { type: 'application/octet-stream' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) setShareable(file);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The export failed. Your Library is unchanged.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!shareable) return;
    try { await navigator.share({ files: [shareable], title: 'Omnave study package' }); }
    catch (failure) { if (!(failure instanceof DOMException && failure.name === 'AbortError')) setError('Sharing was not possible. Use the downloaded file instead.'); }
  };

  return (
    <section aria-label="Export selected items" className="flex flex-col gap-3 [&>button]:self-start rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-sm text-[var(--ux-ink)]">
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={history} onChange={(event) => setHistory(event.target.checked)} className="h-5 w-5 accent-[var(--ux-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]" />
        <span>Include my study history (flashcard ratings and quiz attempts)</span>
      </label>
      <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{PORTABLE_NOTICE}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => void exportSelected()} disabled={busy || selected.length === 0}>{busy ? 'Exporting…' : exportButtonLabel(selected.length)}</button>
        {shareable && <button type="button" className={button} onClick={() => void share()}>Share file</button>}
      </div>
      {lines.length > 0 && <div role="status">{lines.map((line) => <p key={line} className="m-0">{line}</p>)}</div>}
      {error && <p role="alert" className="m-0 text-red-700">{error}</p>}
    </section>
  );
}
