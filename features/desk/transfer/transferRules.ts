// Pure rules for sending one exported study package through the learner's account (O5-B). The same limits are enforced
// again by the database (see supabase/migrations/20261114120000_study_transfers.sql); this module gives the specific messages.

const MiB = 1024 * 1024;

export const TRANSFER_LIMITS = {
  maxBytes: 50 * MiB,
  maxActive: 5,
  maxTotalBytes: 150 * MiB,
  retentionDays: 7,
  stalePendingMinutes: 60,
  downloadUrlSeconds: 60,
} as const;

export class TransferError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'TransferError';
    this.code = code;
    this.status = status;
  }
}

export interface TransferInput {
  fileName: string;
  sizeBytes: number;
  sha256: string;
  schemaVersion: number;
  workspaceCount: number;
  recordCount: number;
  originalCount: number;
  includesHistory: boolean;
}

export interface TransferRecord {
  id: string;
  status: 'pending' | 'ready';
  sizeBytes: number;
  createdAt: string;
  expiresAt: string;
}

const isInt = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const between = (value: unknown, min: number, max: number): value is number => isInt(value) && value >= min && value <= max;

/** Checks what the client says about the file it is about to send, and returns only the known fields. */
export function validateTransferInput(raw: unknown): TransferInput {
  const input = raw as Partial<Record<keyof TransferInput, unknown>> | null;
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TransferError('TRANSFER_INVALID_REQUEST', 'Describe the file you want to send.');
  const { fileName, sizeBytes, sha256, schemaVersion, workspaceCount, recordCount, originalCount, includesHistory } = input;
  if (typeof fileName !== 'string' || !fileName.toLowerCase().endsWith('.omnave') || fileName.length < 8 || fileName.length > 255 || /[/\\]/.test(fileName)) {
    throw new TransferError('TRANSFER_INVALID_FILE', 'Choose a study package file ending in .omnave.');
  }
  if (!isInt(sizeBytes) || sizeBytes < 1) throw new TransferError('TRANSFER_INVALID_SIZE', 'The file is empty or its size is not valid.');
  if (sizeBytes > TRANSFER_LIMITS.maxBytes) {
    throw new TransferError('TRANSFER_TOO_LARGE', 'This package is larger than 50 MiB, which is the most you can send through your account. Send the file yourself instead (USB, AirDrop, or a drive).');
  }
  if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) throw new TransferError('TRANSFER_INVALID_HASH', 'The file checksum is not valid.');
  if (!between(schemaVersion, 1, 1_000) || !between(workspaceCount, 1, 100) || !between(recordCount, 0, 5000) || !between(originalCount, 0, 200) || typeof includesHistory !== 'boolean') {
    throw new TransferError('TRANSFER_INVALID_COUNTS', 'The package description is not valid.');
  }
  return { fileName, sizeBytes, sha256, schemaVersion, workspaceCount, recordCount, originalCount, includesHistory };
}

const QUOTA_ERRORS = {
  TRANSFER_QUOTA_COUNT: `You already have ${TRANSFER_LIMITS.maxActive} transfers waiting. Delete one, or import it, before sending another.`,
  TRANSFER_QUOTA_BYTES: 'Your waiting transfers would use more than 150 MiB. Delete one before sending another.',
} as const;

export const quotaError = (code: keyof typeof QUOTA_ERRORS) => new TransferError(code, QUOTA_ERRORS[code], 409);

/** `active` are the owner's unexpired transfers, pending ones included. */
export function checkQuota(active: Array<{ sizeBytes: number }>, newSize: number) {
  if (active.length >= TRANSFER_LIMITS.maxActive) throw quotaError('TRANSFER_QUOTA_COUNT');
  if (active.reduce((sum, item) => sum + item.sizeBytes, 0) + newSize > TRANSFER_LIMITS.maxTotalBytes) throw quotaError('TRANSFER_QUOTA_BYTES');
}

export const isExpired = (item: Pick<TransferRecord, 'expiresAt'>, now: Date) => Date.parse(item.expiresAt) <= now.getTime();
export const isVisibleToOwner = (item: TransferRecord, now: Date) => item.status === 'ready' && !isExpired(item, now);
export const isStalePending = (item: TransferRecord, now: Date) =>
  item.status === 'pending' && Date.parse(item.createdAt) <= now.getTime() - TRANSFER_LIMITS.stalePendingMinutes * 60_000;

export const retentionText = () => `It is kept for ${TRANSFER_LIMITS.retentionDays} days and then deleted automatically. You can delete it sooner at any time.`;

export const TRANSFER_NOTICE = `Sending puts a copy of this file in a private area of your account so you can fetch it on another device. It is not encrypted by Omnave, so the Omnave service can technically read what is in it; no one else can. ${retentionText()} Nothing is available offline on the other device until you import it there.`;

export function expiryText(expiresAt: string, now: Date): string {
  const minutes = Math.floor((Date.parse(expiresAt) - now.getTime()) / 60_000);
  if (minutes <= 0) return 'Expired';
  if (minutes < 60) return `Expires in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `Expires in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.ceil(minutes / 1440); // a transfer sent a moment ago has just under 7 days left, which reads as 7
  return `Expires in ${days} days`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MiB) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / MiB).toFixed(1)} MB`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function describeTransfer(item: { workspaceCount: number; originalCount: number; includesHistory: boolean; sizeBytes: number }): string {
  return [
    plural(item.workspaceCount, 'item'),
    item.originalCount ? plural(item.originalCount, 'original document') : '',
    formatSize(item.sizeBytes),
    item.includesHistory ? 'with study history' : '',
  ].filter(Boolean).join(' · ');
}
