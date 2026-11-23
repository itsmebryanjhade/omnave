import { randomUUID } from 'node:crypto';
import { batchKey, CLOUD_DRAFT_LIMITS, CloudDraftError } from '#cloud-draft-rules';

// One batch of cloud flashcard drafts: reserve a credit, generate, charge or refund. The service holds the rules; the
// ledger, the AI engine and the allowance are injected so every path can be tested without a provider or a database.
// The source text is only ever passed to `generate`; it is not logged, stored or echoed back.

export interface DraftDeps {
  rateLimit(userId: string): boolean;
  /** Reserves one draft credit. `nonce` comes back only if this call created the reservation, so a repeated key is detectable. */
  reserve(userId: string, key: string, nonce: string): Promise<{ state: string; nonce: string | null }>;
  settle(userId: string, key: string, state: 'CONSUMED' | 'REFUNDED'): Promise<void>;
  generate(args: { userId: string; text: string; count: number; avoidFronts: string[] }): Promise<{ cards: Array<{ front: string; back: string }> }>;
  allowance(userId: string): Promise<Record<string, unknown>>;
}

const MAX_BATCH_INDEX = CLOUD_DRAFT_LIMITS.maxCards / CLOUD_DRAFT_LIMITS.cardsPerBatch - 1;
const MAX_ATTEMPT = 3;
const MAX_AVOID_FRONTS = 100;
const MAX_FRONT_LENGTH = 120;
const invalid = () => new CloudDraftError('CLOUD_DRAFT_INVALID_JOB', 'The generation request is not valid.');

export interface DraftBatchRequest { jobId: string; batchIndex: number; attempt: number; text: string; avoidFronts: string[] }

export function validateDraftRequest(raw: unknown): DraftBatchRequest {
  const body = raw as Record<string, unknown> | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new CloudDraftError('CLOUD_DRAFT_INVALID_REQUEST', 'Describe the cards you want.');
  const { jobId, batchIndex, attempt, text, avoidFronts } = body;
  if (typeof jobId !== 'string' || !Number.isInteger(batchIndex) || (batchIndex as number) < 0 || (batchIndex as number) > MAX_BATCH_INDEX
    || !Number.isInteger(attempt) || (attempt as number) < 1 || (attempt as number) > MAX_ATTEMPT) throw invalid();
  batchKey(jobId, batchIndex as number, attempt as number); // also checks the job ID is a real UUID
  const clean = typeof text === 'string' ? text.replace(/\r\n?/g, '\n').trim() : '';
  if (clean.length < CLOUD_DRAFT_LIMITS.minChars) throw new CloudDraftError('CLOUD_DRAFT_TEXT_TOO_SHORT', `Select at least ${CLOUD_DRAFT_LIMITS.minChars} characters of text to write cards from.`);
  if (clean.length > CLOUD_DRAFT_LIMITS.maxChars) throw new CloudDraftError('CLOUD_DRAFT_TEXT_TOO_LONG', 'That is more text than one batch can use. Select less text.');
  const fronts = avoidFronts ?? [];
  if (!Array.isArray(fronts) || fronts.length > MAX_AVOID_FRONTS || fronts.some((front) => typeof front !== 'string')) {
    throw new CloudDraftError('CLOUD_DRAFT_INVALID_REQUEST', 'The list of earlier cards is not valid.');
  }
  return {
    jobId, batchIndex: batchIndex as number, attempt: attempt as number, text: clean,
    avoidFronts: (fronts as string[]).map((front) => front.replace(/\s+/g, ' ').trim().slice(0, MAX_FRONT_LENGTH)).filter(Boolean),
  };
}

const cancelled = () => new CloudDraftError('CLOUD_DRAFT_CANCELLED', 'The request was cancelled, so you were not charged.', 499);

/** `signal` is the browser's request signal: it fires if the learner cancels or disconnects. */
export async function generateDraftBatch(deps: DraftDeps, userId: string, raw: unknown, signal?: AbortSignal) {
  const request = validateDraftRequest(raw);
  const cards = await runCreditedGeneration(deps, userId, batchKey(request.jobId, request.batchIndex, request.attempt), async () =>
    (await deps.generate({ userId, text: request.text, count: CLOUD_DRAFT_LIMITS.cardsPerBatch, avoidFronts: request.avoidFronts })).cards, signal);
  return { jobId: request.jobId, batchIndex: request.batchIndex, cards };
}

export async function runCreditedGeneration<T>(deps: Pick<DraftDeps, 'rateLimit' | 'reserve' | 'settle'>, userId: string, key: string, generate: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw cancelled();
  if (!deps.rateLimit(userId)) throw new CloudDraftError('CLOUD_DRAFT_RATE_LIMITED', 'Too many requests. Wait a moment and try again.', 429);

  const nonce = randomUUID();
  const reservation = await deps.reserve(userId, key, nonce);
  // A key that was already used (settled, or reserved by another request) is never generated or charged again.
  if (reservation.state !== 'RESERVED' || reservation.nonce !== nonce) {
    throw new CloudDraftError('CLOUD_DRAFT_DUPLICATE', 'This generation was already requested. No additional generation was started. Check your saved drafts and credit balance.', 409);
  }

  let output: T;
  try {
    output = await generate();
  } catch (error) {
    await deps.settle(userId, key, 'REFUNDED').catch(() => undefined); // never hide the original error; the sweep refunds stale reservations
    if (error instanceof CloudDraftError) throw error;
    throw new CloudDraftError('CLOUD_DRAFT_PROVIDER_FAILED', 'The AI service could not create this draft. You were not charged. Try again in a moment.', 502);
  }
  // The learner went away while the cards were being written: they cannot receive them, so they are not charged.
  if (signal?.aborted) {
    await deps.settle(userId, key, 'REFUNDED').catch(() => undefined);
    throw cancelled();
  }
  // The cards exist, so a failure to record the charge must not discard them; the sweep refunds an unsettled reservation.
  await deps.settle(userId, key, 'CONSUMED').catch(() => undefined);
  return output;
}

export const getDraftAllowance = (deps: DraftDeps, userId: string) => deps.allowance(userId);

/** Refunds reservations that a crash left behind, so a closed tab never costs a credit for the rest of the month. */
export async function refundStaleDrafts(store: { refundReservedBefore(cutoff: Date): Promise<number> }, now: Date): Promise<number> {
  return store.refundReservedBefore(new Date(now.getTime() - 15 * 60_000));
}

/** Best-effort per server instance; the credit allowance is the real limit. */
export function createRateLimiter(max: number, windowMs: number, clock: () => number = Date.now) {
  const seen = new Map<string, number[]>();
  return (userId: string) => {
    const now = clock();
    const recent = (seen.get(userId) ?? []).filter((at) => at > now - windowMs);
    if (recent.length >= max) { seen.set(userId, recent); return false; }
    recent.push(now);
    seen.set(userId, recent);
    return true;
  };
}
