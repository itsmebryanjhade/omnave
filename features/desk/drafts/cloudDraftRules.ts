// Pure rules for cloud-generated flashcard drafts (O5-C): what a job costs, how much text is sent, and the exact
// wording shown before anything leaves the device. The server enforces the same limits again; this module gives the
// learner the specific messages and the quote.

export const CLOUD_DRAFT_LIMITS = {
  cardsPerBatch: 10,
  minCards: 10,
  maxCards: 50,
  /** Most characters of source text sent in one batch request. */
  maxChars: 12_000,
  /** Less than this is not enough to write cards from. */
  minChars: 80,
} as const;

export class CloudDraftError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'CloudDraftError';
    this.code = code;
    this.status = status;
  }
}

export interface CutText { text: string; truncated: boolean; originalLength: number }

const isHighSurrogate = (char: string | undefined) => !!char && char >= '\ud800' && char <= '\udbff';

/** Normalises line endings and cuts at a paragraph, then a sentence, then a word, never inside a character. */
export function cutSourceText(raw: string): CutText {
  const text = raw.replace(/\r\n?/g, '\n').trim();
  const max = CLOUD_DRAFT_LIMITS.maxChars;
  if (text.length <= max) return { text, truncated: false, originalLength: text.length };

  const end = isHighSurrogate(text[max - 1]) ? max - 1 : max;
  const window = text.slice(0, end);
  const floor = Math.floor(max / 2); // do not give up more than half the allowed text to find a tidy boundary

  const paragraph = window.lastIndexOf('\n\n');
  if (paragraph >= floor) return { text: window.slice(0, paragraph).trimEnd(), truncated: true, originalLength: text.length };

  let sentence = -1;
  for (const match of window.matchAll(/[.!?]["')\]]*(?=\s)/g)) sentence = match.index + match[0].length;
  if (sentence >= floor) return { text: window.slice(0, sentence).trimEnd(), truncated: true, originalLength: text.length };

  const space = window.search(/\s\S*$/);
  if (space >= floor) return { text: window.slice(0, space).trimEnd(), truncated: true, originalLength: text.length };

  return { text: window, truncated: true, originalLength: text.length };
}

export interface CloudDraftJob {
  cards: number;
  batches: number;
  credits: number;
  text: string;
  charsSent: number;
  originalLength: number;
  truncated: boolean;
}

export function planCloudDraftJob(input: { cards: unknown; text: unknown }): CloudDraftJob {
  const { cards, text } = input;
  const { cardsPerBatch, minCards, maxCards, minChars } = CLOUD_DRAFT_LIMITS;
  if (typeof cards !== 'number' || !Number.isInteger(cards) || cards < minCards || cards > maxCards || cards % cardsPerBatch !== 0) {
    throw new CloudDraftError('CLOUD_DRAFT_INVALID_COUNT', `Choose ${minCards}, 20, 30, 40 or ${maxCards} cards.`);
  }
  if (typeof text !== 'string' || text.trim().length < minChars) {
    throw new CloudDraftError('CLOUD_DRAFT_TEXT_TOO_SHORT', `Select at least ${minChars} characters of text to write cards from.`);
  }
  const cut = cutSourceText(text);
  const batches = cards / cardsPerBatch;
  return { cards, batches, credits: batches, text: cut.text, charsSent: cut.text.length, originalLength: cut.originalLength, truncated: cut.truncated };
}

export type AllowanceOutcome = { kind: 'enough' | 'partial' | 'none'; batchesPossible: number };

/** What the learner's remaining credits allow: the whole job, only the first batches, or nothing. */
export function allowanceOutcome(remaining: number, credits: number): AllowanceOutcome {
  if (remaining <= 0) return { kind: 'none', batchesPossible: 0 };
  if (remaining >= credits) return { kind: 'enough', batchesPossible: credits };
  return { kind: 'partial', batchesPossible: remaining };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Transport retries share the first attempt's existing ledger key; they cannot authorize another charge. */
export function batchKey(jobId: string, batchIndex: number, attempt: number): string {
  if (!UUID.test(jobId) || !Number.isInteger(batchIndex) || batchIndex < 0 || !Number.isInteger(attempt) || attempt < 1) {
    throw new CloudDraftError('CLOUD_DRAFT_INVALID_JOB', 'The generation request is not valid.');
  }
  return `${jobId}:${batchIndex}:1`;
}

export const CLOUD_DRAFT_NOTICE = 'This runs in the cloud. The text shown below will be sent to an AI provider to write the draft cards; Omnave does not keep it. You are charged one credit for each batch of 10 cards that finishes, and a batch that fails is refunded. Drafts are saved on this device as they arrive, and nothing becomes a flashcard set until you review the cards and create it.';

const credits = (n: number) => `${n} ${n === 1 ? 'credit' : 'credits'}`;
const count = (n: number) => n.toLocaleString('en-US');

/** The exact quote, line by line, for the confirm screen. `remaining` is the learner's credits left this month. */
export function quoteLines(job: CloudDraftJob, remaining: number): string[] {
  const lines = [
    `This will use up to ${credits(job.credits)} and write up to ${job.cards} cards.`,
    'You are charged only for batches that finish.',
  ];
  if (job.truncated) lines.push(`Your text is longer than the limit, so only the first ${count(job.charsSent)} of ${count(job.originalLength)} characters will be sent.`);
  const outcome = allowanceOutcome(remaining, job.credits);
  if (outcome.kind === 'none') lines.push('You have no credits left this month.');
  else {
    lines.push(`You have ${credits(remaining)} left.`);
    if (outcome.kind === 'partial') lines.push(`That is less than this job may need, so it would stop after ${outcome.batchesPossible} ${outcome.batchesPossible === 1 ? 'batch' : 'batches'}.`);
  }
  return lines;
}
