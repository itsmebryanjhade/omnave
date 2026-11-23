'use client';

import React, { useEffect, useRef, useState } from 'react';
import { browserDraftDeps, fetchAllowance, runCloudDraftJob, type Allowance, type JobProgress } from '../drafts/cloudDraftClient';
import { allowanceOutcome, CLOUD_DRAFT_NOTICE, CLOUD_DRAFT_LIMITS, planCloudDraftJob, quoteLines, type CloudDraftJob } from '../drafts/cloudDraftRules';
import type { DraftBatchInput, DraftJob } from '../drafts/draftBatch';
import type { LocalDraftStorage } from '../storage/localDrafts';
import { sourceText, type ArtifactSource } from '../generation/artifactSource';
import { receivedFor, forgetReceived } from '../generation/recovery';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { GenerationSourcePicker, GenerationSourcePreview, useGenerationSources } from './GenerationSourcePicker';

import { PILL_PRIMARY as primary, PILL_SECONDARY as secondary } from '@/components/ds/buttons';
import { Segmented } from '@/components/ds/controls';
const COUNTS = [10, 20, 30, 40, 50];

/**
 * Optional flashcard drafts written by a cloud AI service. Everything is behind buttons: opening this makes no request,
 * the first press asks for the learner's credits, and only the confirm sends text. Drafts are saved on the device as they
 * arrive and join the same review list as the rules-based drafts.
 */
export function CloudDraftSection({ noteTitle, workspaceId, drafts, onReview, sourceSnapshot, sourceSaved = true }: {
  sourceSnapshot?: ArtifactSource;
  sourceSaved?: boolean;
  noteTitle: string;
  workspaceId: string;
  drafts: LocalDraftStorage;
  onReview: (job: DraftJob) => void;
}) {
  const {notes}=useDeskStorage();
  const sourceSelection=useGenerationSources(sourceSnapshot,workspaceId,notes.attachments,sourceSaved);
  const controller = useRef<AbortController | null>(null);
  const requesting=useRef(false);
  const [count, setCount] = useState(10);
  const [step, setStep] = useState<'idle' | 'checking' | 'confirm' | 'running'>('idle');
  const [pending, setPending] = useState<{ job: CloudDraftJob; allowance: Allowance; source?: ArtifactSource } | null>(null);
  const [progress, setProgress] = useState<JobProgress>({ batchIndex: 0, batches: 1, cardsSaved: 0 });
  const [lines, setLines] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<DraftJob[]>([]);
  const [reload, setReload] = useState(0);
  const [unsavedBatch, setUnsavedBatch] = useState<DraftBatchInput | null>(() => {
    const item=receivedFor(`flashcards:${workspaceId}`);
    return item?.kind==='flashcards'?item.batch:null;
  });

  const retrySaving = async () => {
    if (!unsavedBatch) return;
    try {
      await drafts.receiveBatch(unsavedBatch);
      forgetReceived(`flashcards:${workspaceId}`);
      setUnsavedBatch(null);
      setError(null);
      setReload((value) => value + 1);
      setLines(['Recovered cards saved on this device. No generation or additional credits were used.']);
    } catch (failure) { fail(failure); }
  };

  const downloadUnsaved = () => {
    if (!unsavedBatch) return;
    const text = unsavedBatch.cards.map((card, index) => `## Card ${index + 1}\n\n${card.front}\n\n${card.back}`).join('\n\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'omnave-recovered-cards.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    let active = true;
    drafts.listJobs().then((list) => { if (active) setJobs(list.filter((job) => job.workspaceId === workspaceId)); }).catch(() => undefined);
    return () => { active = false; };
  }, [drafts, workspaceId, reload]);

  const fail = (failure: unknown) => setError(failure instanceof Error ? failure.message : 'Something went wrong. Your note and cards on this device are unchanged.');

  const start = async () => {
    if(requesting.current)return;
    requesting.current=true;
    setError(null);
    setLines([]);
    setStep('checking');
    try {
      const source=sourceSelection.read();
      const job = planCloudDraftJob({ cards: count, text: sourceText(source) });
      setPending({ job, allowance: await fetchAllowance(browserDraftDeps(drafts)), source });
      setStep('confirm');
    } catch (failure) {
      fail(failure);
      setStep('idle');
    } finally { requesting.current=false; }
  };

  const confirm = async () => {
    if (!pending||requesting.current) return;
    requesting.current=true;
    const abort = new AbortController();
    controller.current = abort;
    setStep('running');
    setProgress({ batchIndex: 0, batches: pending.job.batches, cardsSaved: 0 });
    try {
      const result = await runCloudDraftJob({ job: pending.job, workspaceId, noteTitle, source: pending.source }, browserDraftDeps(drafts), { signal: abort.signal, onProgress: setProgress });
      setUnsavedBatch(result.unsavedBatch ?? null);
      setLines([`Saved ${result.cardsSaved} cards in ${result.completedBatches} of ${pending.job.batches} batches.`, ...(result.stopped ? [result.stopped.message] : [])]);
      setReload((value) => value + 1);
    } catch (failure) {
      fail(failure);
    } finally {
      controller.current = null;
      requesting.current=false;
      setPending(null);
      setStep('idle');
    }
  };

  const discard = async (job: DraftJob) => {
    try { await drafts.discardJob(job.jobId); setReload((value) => value + 1); }
    catch (failure) { fail(failure); }
  };

  const outcome = pending ? allowanceOutcome(pending.allowance.remaining, pending.job.credits) : null;

  const credits = (n: number) => n / CLOUD_DRAFT_LIMITS.cardsPerBatch;

  return (
    <section aria-label="Cloud AI drafts" className="flex flex-col gap-4 text-sm text-[var(--ux-ink)]">
      {jobs.length > 0 && (
        <div className="flex flex-col gap-2 rounded-3xl bg-[var(--ux-notes-bg)] p-4 text-[var(--ux-notes-ink)]">
          <h3 className="m-0 text-sm font-semibold">Unreviewed AI drafts</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {jobs.map((job) => (
              <li key={job.jobId} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--ux-surface)] p-3 text-[var(--ux-ink)]">
                <span className="min-w-0 flex-1 text-sm">{job.cards.length} cards · {new Date(job.createdAt).toLocaleString()}</span>
                <button type="button" className={primary} onClick={() => onReview(job)}>Review these cards</button>
                <button type="button" className={secondary} onClick={() => void discard(job)}>Discard</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === 'idle' && (
        <div className="flex flex-col gap-4 rounded-3xl bg-[var(--ux-canvas)] p-4">
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm font-semibold">How many cards?</p>
            <Segmented
              label="Number of cards"
              value={count}
              onChange={setCount}
              options={COUNTS.map((n) => ({ value: n, label: `${n}`, hint: `${credits(n)} ${credits(n) === 1 ? 'credit' : 'credits'}` }))}
            />
          </div>
          <GenerationSourcePicker selection={sourceSelection}/>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={primary} disabled={Boolean(unsavedBatch) || sourceSelection.loading} onClick={() => void start()}>Write cards with cloud AI</button>
            <span className="text-xs text-[var(--ux-muted)]">Next you see the exact text and the credit cost. Nothing is sent yet.</span>
          </div>
        </div>
      )}
      {step === 'checking' && <p role="status" className="m-0">Checking your credits…</p>}

      {step === 'confirm' && pending && (
        <div className="flex flex-col gap-3 rounded-3xl border border-[var(--ux-border)] p-4">
          <p className="m-0 text-base font-semibold">Ready to send</p>
          <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{CLOUD_DRAFT_NOTICE}</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">{quoteLines(pending.job, pending.allowance.remaining).map((line) => <li key={line} className="flex gap-2"><span aria-hidden="true" className="text-[var(--ux-brand)]">•</span>{line}</li>)}</ul>
          {pending.source&&<GenerationSourcePreview source={pending.source}/>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={outcome?.kind === 'none'} onClick={() => void confirm()}>Send and write cards</button>
            <button type="button" className={secondary} onClick={() => { setPending(null); setStep('idle'); }}>Cancel</button>
          </div>
        </div>
      )}

      {step === 'running' && (
        <div className="flex flex-col gap-3 rounded-3xl border border-[var(--ux-border)] p-4">
          <p role="status" className="m-0">Writing batch {Math.min(progress.batchIndex + 1, progress.batches)} of {progress.batches}… {progress.cardsSaved} cards saved so far.</p>
          <div role="progressbar" aria-label="Writing progress" aria-valuemin={0} aria-valuemax={progress.batches} aria-valuenow={progress.batchIndex} className="h-2 w-full overflow-hidden rounded-full bg-[var(--ux-canvas)]">
            <div className="h-full bg-[var(--ux-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${(progress.batchIndex / progress.batches) * 100}%` }} />
          </div>
          <button type="button" className={`${secondary} self-start`} onClick={() => controller.current?.abort()}>Cancel</button>
        </div>
      )}

      <div aria-live="polite" className="empty:-mt-4">{lines.map((line) => <p key={line} role="status" className="m-0 text-xs">{line}</p>)}</div>
      {error && <p role="alert" className="m-0 text-sm text-red-700">{error}{/sign.?in|not signed/i.test(error) && <> <a href="/login" className="font-semibold underline">Sign in</a></>}</p>}
      {unsavedBatch && (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="m-0">{unsavedBatch.cards.length} received cards are only in this tab. Save or download them before leaving.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => void retrySaving()}>Retry saving cards</button>
            <button type="button" className={secondary} onClick={downloadUnsaved}>Download these cards</button>
          </div>
        </div>
      )}
    </section>
  );
}
