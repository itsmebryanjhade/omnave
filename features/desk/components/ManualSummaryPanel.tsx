'use client';

import { SourceReference, ItemSourceRevisions } from './SourceArtifacts';

import React, { useCallback, useEffect, useState } from 'react';
import { AlignLeft, Trash2 } from 'lucide-react';
import { MarkdownNoteEditor } from './MarkdownNoteEditor';
import { useNoteAutosave } from '../useNoteAutosave';
import type { SummaryStorage } from '../storage/summaryStorage';
import type { ManualSummary, ManualSummaryView, NoteSource } from '../types';
import { PanelSkeleton } from '@/components/ds/skeleton';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const secondary = `inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] disabled:opacity-60 ${FOCUS}`;
const primary = `inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-[var(--ux-brand)] px-5 text-sm font-semibold text-white hover:bg-[var(--ux-brand-hover)] disabled:opacity-60 ${FOCUS}`;

/** The editor and autosave work on note-shaped records, so a summary is presented to them as one. */
const asNote = (summary: ManualSummary): NoteSource => ({
  id: summary.id, workspaceId: summary.workspaceId, title: summary.title, markdown: summary.markdown,
  version: summary.version, updatedAt: summary.updatedAt,
});

type RenderRegeneration=(summary:ManualSummaryView,onBack:()=>void,onUpdated:(summary:ManualSummaryView)=>void)=>React.ReactNode;
function SummaryEditor({ summary, storage, onKept, onRemoved, renderRegeneration }: {
  summary: ManualSummaryView;
  storage: SummaryStorage;
  onKept: (summary: ManualSummaryView) => void;
  onRemoved: () => void;
  renderRegeneration?:RenderRegeneration;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regenerate,setRegenerate]=useState(false);
  const saveNote = useCallback(async (input: Parameters<SummaryStorage['save']>[0]) => asNote(await storage.save(input)), [storage]);
  const { state, dispatch, retry } = useNoteAutosave({ initialNote: asNote(summary), saveNote, onlineTarget: null });

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await action(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Something went wrong. Your summary is unchanged.'); } finally { setBusy(false); }
  };

  if(regenerate&&renderRegeneration)return <>{renderRegeneration({...summary,...state.note},()=>setRegenerate(false),onKept)}</>;
  return (
    <div className="space-y-3">
      {summary.source&&<SourceReference source={summary.source}/>}
      {Boolean(summary.passages?.length)&&<details><summary className="min-h-11 cursor-pointer text-sm font-semibold">Recorded replacement passages ({summary.passages!.length})</summary><p className="text-xs">Recorded when applied. Later manual edits do not change these creation records.</p>{summary.passages!.map((passage,index)=><div key={index}><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-sm">{passage.text}</pre><ItemSourceRevisions source={passage.source}/></div>)}</details>}
      {renderRegeneration&&<button type="button" className={secondary} disabled={busy||state.saveState!=='saved'} onClick={()=>setRegenerate(true)}>Regenerate selected content</button>}
      {summary.outOfDate && (
        <div role="status" className="flex flex-col gap-3 rounded-3xl bg-amber-50 p-5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-semibold">Out of date</p>
            <p>The note changed after this summary was written. Your summary is exactly as you left it; keep it, or edit it to match.</p>
          </div>
          <button type="button" className={`shrink-0 self-start sm:self-auto ${secondary}`} disabled={busy} onClick={() => void run(async () => onKept(await storage.keepAsIs(summary.id)))}>Keep as is</button>
        </div>
      )}
      <MarkdownNoteEditor state={state} dispatch={dispatch} onRetrySave={retry} savedLabel="Saved on this device" titleLabel="Summary title" contentLabel="Summary text" placeholder={'Sum up the main ideas in your own words.\nTip: a few short bullet points (- like this) are easier to review.'} />
      <div aria-label="Summary actions" role="group" className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-sm text-red-700">{error}</p>}
        <button
          type="button"
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 ${FOCUS}`}
          disabled={busy}
          onClick={() => {
            if (window.confirm('Delete this summary? This cannot be undone.')) void run(async () => { await storage.remove(summary.id); onRemoved(); });
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete summary
        </button>
      </div>
    </div>
  );
}

/** Summary tab for the local Library: write your own summary of a workspace. Nothing is generated. */
export function ManualSummaryPanel({ storage, workspaceId, renderRegeneration }: { storage: SummaryStorage; workspaceId: string; renderRegeneration?:RenderRegeneration }) {
  const [summary, setSummary] = useState<ManualSummaryView | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    storage.getForWorkspace(workspaceId)
      .then((value) => { if (active) { setSummary(value); setError(null); } })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : 'Could not open your summary.'); });
    return () => { active = false; };
  }, [storage, workspaceId, attempt]);

  if (error) {
    return (
      <div role="alert" className="space-y-3 rounded-3xl bg-red-50 p-5 text-sm text-red-800">
        <p>{error}</p>
        <button type="button" className={secondary} onClick={() => { setError(null); setSummary(undefined); setAttempt((value) => value + 1); }}>Retry opening summary</button>
      </div>
    );
  }
  if (summary === undefined) return <PanelSkeleton label="Loading your summary…" tint="bg-[var(--ux-summary-bg)]" />;

  if (summary === null) {
    return (
      <div className="flex min-h-[calc(100vh-260px)] flex-col items-center justify-center gap-4 rounded-3xl bg-[var(--ux-summary-bg)] p-8 text-center text-[var(--ux-summary-ink)]">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white"><AlignLeft className="h-6 w-6" aria-hidden="true" /></span>
        <h2 className="text-xl font-semibold text-[var(--ux-ink)]">No summary yet</h2>
        <p className="max-w-md text-sm leading-6 text-[var(--ux-ink)]">Put the main ideas in your own words: writing it yourself is what makes it stick. Nothing is generated, and it never uses AI credits.</p>
        <button
          type="button"
          className={primary}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { setSummary(await storage.create(workspaceId)); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not create a summary.'); } finally { setBusy(false); }
          }}
        >
          Write a summary
        </button>
      </div>
    );
  }

  return <SummaryEditor key={`${summary.id}:${summary.version}`} summary={summary} storage={storage} onKept={setSummary} onRemoved={() => setSummary(null)} renderRegeneration={renderRegeneration}/>;
}
