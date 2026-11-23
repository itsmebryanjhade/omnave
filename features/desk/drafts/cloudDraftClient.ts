import type { CloudDraftJob } from '#cloud-draft-rules';
import { normalizeDraftBatch, type DraftBatchInput } from '#draft-batch';
import { normalizeArtifactSource, sourceText, type ArtifactSource } from '#artifact-source';
import { holdReceived, forgetReceived } from '#generation-recovery';
import { refsForSources } from '#source-revisions';

// The browser side of cloud flashcard drafts: runs a confirmed job one batch at a time, saves each batch on the device
// as soon as it arrives, and stops cleanly on cancel or failure with everything received so far kept. It never starts
// by itself, refuses to start offline, and never falls back to anything else.

export class CloudDraftClientError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'CloudDraftClientError';
    this.code = code;
  }
}

export interface CloudDraftDeps {
  fetch: typeof fetch;
  online: () => boolean;
  baseUrl: string;
  store: { receiveBatch(input: DraftBatchInput): Promise<boolean> };
  newId: () => string;
}

export interface Allowance { limit: number; consumed: number; reserved: number; remaining: number; resetsAt: string }
export interface JobProgress { batchIndex: number; batches: number; cardsSaved: number }
export type StopReason = 'cancelled' | 'limit' | 'failed' | 'storage' | 'signed-out';
export interface JobResult {
  jobId: string;
  completedBatches: number;
  cardsSaved: number;
  batchesNotRun: number;
  /** Received paid output held in memory when local persistence fails. Retry saving it without generating again. */
  unsavedBatch?: DraftBatchInput;
  stopped: { reason: StopReason; message: string; code?: string } | null;
}

const KEPT = ' Cards already received are saved on this device.';
const OFFLINE = 'You are offline. Go online to write cards with cloud AI. Your notes and cards on this device are unaffected.';

const requireOnline = (deps: Pick<CloudDraftDeps, 'online'>) => { if (!deps.online()) throw new CloudDraftClientError('OFFLINE', OFFLINE); };
const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

async function readError(response: Response): Promise<{ code: string; message: string }> {
  try {
    const body = await response.json() as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return { code: body.error.code, message: body.error.message };
  } catch { /* not a JSON answer */ }
  return { code: 'CLOUD_DRAFT_REQUEST_FAILED', message: 'The request to the AI service failed. Try again in a moment.' };
}

export async function fetchAllowance(deps: Pick<CloudDraftDeps, 'fetch' | 'online' | 'baseUrl'>): Promise<Allowance> {
  requireOnline(deps);
  let response: Response;
  try { response = await deps.fetch(`${deps.baseUrl}/api/drafts/allowance`); }
  catch { throw new CloudDraftClientError('CLOUD_DRAFT_REQUEST_FAILED', 'Could not reach your account. Check your connection and try again.'); }
  if (!response.ok) {
    const { code, message } = await readError(response);
    throw new CloudDraftClientError(code, code === 'UNAUTHENTICATED' ? 'You are not signed in. Open the home page, press Sign In, then try again. Your notes and cards on this device are unaffected.' : message);
  }
  return (await response.json() as { allowance: Allowance }).allowance;
}

type BatchOutcome = { cards: Array<{ front: string; back: string }> } | { stop: NonNullable<JobResult['stopped']> };

async function requestBatch(deps: CloudDraftDeps, jobId: string, batchIndex: number, text: string, avoidFronts: string[], signal?: AbortSignal): Promise<BatchOutcome> {
  const attempt = 1;
    let response: Response;
    try {
      response = await deps.fetch(`${deps.baseUrl}/api/drafts/flashcards`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal,
        body: JSON.stringify({ jobId, batchIndex, attempt, text, avoidFronts }),
      });
    } catch (error) {
      if (isAbort(error)) return { stop: { reason: 'cancelled', message: `Generation was cancelled. The batch in progress was stopped; it may still be charged if it had already finished.${KEPT}` } };
      return { stop: { reason: 'failed', message: `The response was lost. This batch may have finished and been charged. Check your credits before confirming a new job; it will not be regenerated automatically.${KEPT}` } };
    }
    if (response.ok) {
      try {
        const body = await response.json() as { cards?: Array<{ front: string; back: string }> };
        if (Array.isArray(body.cards)) return { cards: body.cards };
      } catch { /* fall through */ }
      return { stop: { reason: 'failed', message: `The AI service sent back something that could not be read.${KEPT}` } };
    }
    const { code, message } = await readError(response);
    if (response.status === 401) return { stop: { reason: 'signed-out', code, message: `You are not signed in. Sign in, then try again.${KEPT}` } };
    if (response.status === 402) return { stop: { reason: 'limit', code, message: `${message}${KEPT}` } };
    return { stop: { reason: 'failed', code, message: `${message}${KEPT}` } };
}

export async function runCloudDraftJob(
  input: { job: CloudDraftJob; workspaceId: string; noteTitle: string; source?: ArtifactSource },
  deps: CloudDraftDeps,
  options: { onProgress?: (progress: JobProgress) => void; signal?: AbortSignal } = {},
): Promise<JobResult> {
  requireOnline(deps);
  const { job, workspaceId, noteTitle } = input;
  const snapshot=normalizeArtifactSource(input.source);
  if(snapshot&&sourceText(snapshot)!==job.text)throw new CloudDraftClientError('SOURCE_SELECTION_MISMATCH','The confirmed source text changed. Review the sources and credit cost again.');
  const jobId = deps.newId();
  const avoidFronts: string[] = [];
  let completedBatches = 0;
  let cardsSaved = 0;
  const stopped = (reason: StopReason, message: string, code?: string): JobResult => ({
    jobId, completedBatches, cardsSaved, batchesNotRun: job.batches - completedBatches, stopped: { reason, message, code },
  });

  for (let batchIndex = 0; batchIndex < job.batches; batchIndex += 1) {
    options.onProgress?.({ batchIndex, batches: job.batches, cardsSaved });
    if (options.signal?.aborted) return stopped('cancelled', `Generation was cancelled.${KEPT}`);

    const outcome = await requestBatch(deps, jobId, batchIndex, job.text, avoidFronts, options.signal);
    if ('stop' in outcome) return stopped(outcome.stop.reason, outcome.stop.message, outcome.stop.code);

    const cards = outcome.cards.map((card) => ({ id: deps.newId(), front: card.front, back: card.back, ...(snapshot?{sourceRefs:refsForSources(snapshot)}:{}) }));
    const batch = { jobId, batchIndex, workspaceId, noteTitle, cards, ...(snapshot ? { source: { ...snapshot, method: 'ai' as const } } : {}) };
    try { normalizeDraftBatch(batch,new Date().toISOString()); }
    catch { return stopped('failed','The service returned an invalid batch. Your earlier saved work is unchanged.'); }
    const recoveryKey = `flashcards:${workspaceId}`;
    holdReceived(recoveryKey,{kind:'flashcards',batch});
    try {
      await deps.store.receiveBatch(batch);
      forgetReceived(recoveryKey);
    } catch (error) {
      return { ...stopped('storage', `These cards could not be saved on this device${error instanceof Error ? `: ${error.message}` : '.'} They were still charged. Keep this tab open and retry saving or download the cards.`), unsavedBatch: batch };
    }
    avoidFronts.push(...cards.map((card) => card.front));
    completedBatches += 1;
    cardsSaved += cards.length;
  }
  options.onProgress?.({ batchIndex: job.batches, batches: job.batches, cardsSaved });
  return { jobId, completedBatches, cardsSaved, batchesNotRun: 0, stopped: null };
}

/** The real dependencies for the browser. */
export function browserDraftDeps(store: CloudDraftDeps['store']): CloudDraftDeps {
  return { fetch: (input, init) => fetch(input, init), online: () => navigator.onLine, baseUrl: '', store, newId: () => crypto.randomUUID() };
}
