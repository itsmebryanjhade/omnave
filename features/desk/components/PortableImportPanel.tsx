'use client';

import React, { useImperativeHandle, useRef, useState } from 'react';
import { importPackage, type ImportResult } from '../portable/importPackage';
import { planImport, type ImportPlan } from '../portable/importPlan';
import { parsePackage, type ValidatedPackage } from '../portable/parsePackage';
import { checkPackageFile, describeImportResult, previewRows } from '../portable/portableUi';
import type { LocalPortableStorage } from '../storage/localStudy';

import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';

interface Preview { incoming: ValidatedPackage; plan: ImportPlan }

/** Lets a parent open the same preview for a file it already holds (a verified account download). */
export interface ImportPanelHandle { open(blob: Blob, fileName: string): Promise<void> }

/** Choose a package, see exactly what would happen, confirm, watch progress, read the result. Nothing is stored before the confirm. */
export function PortableImportPanel({ portable, onImported, handleRef, hideChooser }: {
  portable: LocalPortableStorage;
  onImported: (result: ImportResult) => void;
  handleRef?: React.Ref<ImportPanelHandle>;
  hideChooser?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0, title: '' });
  const [lines, setLines] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const prepare = async (source: Blob, fileName: string) => {
    setPreview(null);
    setLines([]);
    setError(null);
    setBusy('checking');
    try {
      checkPackageFile({ name: fileName, size: source.size });
      const incoming = await parsePackage(source);
      const plan = planImport(await portable.snapshot(), incoming, () => crypto.randomUUID(), new Date().toISOString());
      setPreview({ incoming, plan });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'This file could not be opened. Your Library is unchanged.');
    } finally {
      setBusy(null);
    }
  };

  useImperativeHandle(handleRef, () => ({ open: prepare }));

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    await prepare(file, file.name);
    if (input.current) input.current.value = '';
  };

  const confirm = async () => {
    if (!preview) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy('importing');
    setProgress({ done: 0, total: preview.plan.workspaces.length, title: '' });
    try {
      const result = await importPackage(preview.incoming, preview.plan, portable, {
        newId: () => crypto.randomUUID(), now: new Date().toISOString(), signal: abort.signal, onProgress: setProgress,
      });
      setLines(describeImportResult(result));
      setPreview(null);
      onImported(result);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The import failed. Items already stored are complete.');
    } finally {
      controller.current = null;
      setBusy(null);
    }
  };

  const { summary } = preview?.plan ?? {};
  const nothingToDo = !!summary && summary.created + summary.copies + summary.historyRecords === 0;

  return (
    <section aria-label="Import a study package" className="flex flex-col gap-3 [&>button]:self-start text-sm text-[var(--ux-ink)]">
      <div className="flex flex-wrap items-center gap-2">
        {!hideChooser && <button type="button" className={button} onClick={() => input.current?.click()} disabled={busy !== null}>Import a study package</button>}
        {!hideChooser && <input ref={input} type="file" accept=".omnave" className="sr-only" tabIndex={-1} aria-label="Choose a study package file" onChange={(event) => void chooseFile(event.target.files?.[0])} />}
        {busy === 'checking' && <span role="status">Checking the file…</span>}
      </div>
      {preview && busy !== 'importing' && (
        <div className="flex flex-col gap-2 [&>button]:self-start">
          <p role="status" className="m-0 font-medium text-[var(--ux-ink)]">{summary?.text}</p>
          <p className="m-0 text-xs text-[var(--ux-muted)]">Nothing has been stored yet. Your own items are never replaced.</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="What the import will do">
            {previewRows(preview.plan).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--ux-canvas)] px-3 py-2">
                <span className="min-w-0 truncate">{row.title || 'Untitled item'}</span>
                <span className="shrink-0 rounded bg-[var(--ux-notes-bg)] px-2 py-0.5 text-xs text-[var(--ux-brand)]">{row.label}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {!nothingToDo && <button type="button" className={primary} onClick={() => void confirm()}>Import</button>}
            <button type="button" className={button} onClick={() => setPreview(null)}>{nothingToDo ? 'Close' : 'Cancel'}</button>
          </div>
        </div>
      )}
      {busy === 'importing' && (
        <div className="flex flex-col gap-2 [&>button]:self-start">
          <p role="status" className="m-0">{progress.title ? `Importing “${progress.title}”…` : 'Finishing…'}</p>
          <div role="progressbar" aria-label="Import progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} className="h-2 w-full overflow-hidden rounded-full bg-[var(--ux-canvas)]">
            <div className="h-full bg-[var(--ux-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
          </div>
          <button type="button" className={button} onClick={() => controller.current?.abort()}>Cancel import</button>
        </div>
      )}
      {lines.length > 0 && <div role="status">{lines.map((line) => <p key={line} className="m-0">{line}</p>)}</div>}
      {error && <p role="alert" className="m-0 text-red-700">{error}</p>}
    </section>
  );
}
