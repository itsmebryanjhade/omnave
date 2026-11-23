import { openPackage, sha256Hex } from '#package-model';
import { TRANSFER_LIMITS } from '#transfer-rules';

// The browser side of account transfer: send an exported package, list, download and verify, delete. Every call is an
// explicit action by the learner, fails fast when offline, and changes nothing in the local Library.

export class TransferClientError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'TransferClientError';
    this.code = code;
  }
}

export interface UploadTarget { path: string; token: string; signedUrl: string }
export interface UploadOptions { onProgress?: (done: number, total: number) => void; signal?: AbortSignal }
export interface TransferClientDeps {
  fetch: typeof fetch;
  online: () => boolean;
  baseUrl: string;
  upload: (target: UploadTarget, file: Blob, options: UploadOptions) => Promise<void>;
}
export interface TransferSummary {
  id: string; fileName: string; sizeBytes: number; sha256: string; schemaVersion: number; workspaceCount: number;
  recordCount: number; originalCount: number; includesHistory: boolean; status: 'pending' | 'ready'; createdAt: string; expiresAt: string;
}

const OFFLINE = 'You are offline. Go online to send or fetch packages through your account. Your Library on this device is unaffected.';
const mismatch = () => new TransferClientError('HASH_MISMATCH', 'The downloaded file does not match what was sent, so nothing was imported. Try downloading again.');

function requireOnline(deps: TransferClientDeps) {
  if (!deps.online()) throw new TransferClientError('OFFLINE', OFFLINE);
}

async function apiError(response: Response): Promise<TransferClientError> {
  try {
    const body = await response.json() as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return new TransferClientError(body.error.code, body.error.message);
  } catch { /* not a JSON answer */ }
  return new TransferClientError('TRANSFER_REQUEST_FAILED', 'The request to your account failed. Try again in a moment.');
}

async function call(deps: TransferClientDeps, path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try { response = await deps.fetch(`${deps.baseUrl}${path}`, init); }
  catch { throw new TransferClientError('TRANSFER_REQUEST_FAILED', 'Could not reach your account. Check your connection and try again.'); }
  if (!response.ok) throw await apiError(response);
  return response;
}

const json = (value: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });

/** Cleanup is best-effort; never report the remote file removed unless the server confirms it. */
const discard = (deps: TransferClientDeps, id: string) => deps.fetch(`${deps.baseUrl}/api/transfers/${id}`, { method: 'DELETE' }).then(response=>response.ok).catch(() => false);

export async function sendTransfer(file: Blob, fileName: string, deps: TransferClientDeps, options: UploadOptions = {}): Promise<TransferSummary> {
  requireOnline(deps);
  // Only a real, well-formed package is ever sent; its own manifest supplies the counts.
  const { manifest } = await openPackage(file).catch((error: unknown) => {
    throw new TransferClientError('NOT_A_PACKAGE', error instanceof Error ? error.message : 'This file is not a study package.');
  });
  const created = await (await call(deps, '/api/transfers', json({
    fileName, sizeBytes: file.size, sha256: await sha256Hex(new Uint8Array(await file.arrayBuffer())), schemaVersion: manifest.schemaVersion,
    workspaceCount: manifest.counts.workspaces, recordCount: manifest.counts.records, originalCount: manifest.counts.originals, includesHistory: manifest.includesHistory,
  }))).json() as { transfer: TransferSummary; upload: UploadTarget };

  try {
    await deps.upload(created.upload, file, options);
    return (await (await call(deps, `/api/transfers/${created.transfer.id}/complete`, { method: 'POST' })).json() as { transfer: TransferSummary }).transfer;
  } catch (error) {
    const removed=await discard(deps, created.transfer.id);
    if(!removed)throw new TransferClientError('TRANSFER_CLEANUP_UNCONFIRMED','The transfer could not be completed, and removal from your account could not be confirmed. Refresh your account transfers and check the file before retrying. Your local Library is unchanged.');
    if (error instanceof TransferClientError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new TransferClientError('CANCELLED', 'Sending was cancelled. The incomplete transfer was removed from your account. Your Library is unchanged.');
    throw new TransferClientError('UPLOAD_FAILED', 'The upload did not finish. The incomplete transfer was removed from your account. Your Library is unchanged.');
  }
}

export async function listTransfers(deps: TransferClientDeps): Promise<TransferSummary[]> {
  requireOnline(deps);
  return (await (await call(deps, '/api/transfers')).json() as { transfers: TransferSummary[] }).transfers;
}

export async function deleteTransfer(id: string, deps: TransferClientDeps): Promise<void> {
  requireOnline(deps);
  await call(deps, `/api/transfers/${id}`, { method: 'DELETE' });
}

/** Downloads into memory and hands the file over only after its size and SHA-256 match what was recorded when it was sent. */
export async function downloadTransfer(id: string, deps: TransferClientDeps, options: { onProgress?: (done: number, total: number) => void; signal?: AbortSignal } = {}): Promise<{ blob: Blob; fileName: string }> {
  requireOnline(deps);
  const info = await (await call(deps, `/api/transfers/${id}/download`)).json() as { url: string; sha256: string; sizeBytes: number; fileName: string };
  if(!Number.isSafeInteger(info.sizeBytes)||info.sizeBytes<1||info.sizeBytes>TRANSFER_LIMITS.maxBytes||typeof info.sha256!=='string'||!/^[0-9a-f]{64}$/.test(info.sha256))throw new TransferClientError('TRANSFER_INVALID_METADATA','The account transfer has an invalid size or checksum. No file was downloaded or imported.');
  let response: Response;
  try { response = await deps.fetch(info.url, { signal: options.signal }); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new TransferClientError('CANCELLED', 'The download was cancelled. Nothing was imported.');
    throw new TransferClientError('TRANSFER_REQUEST_FAILED', 'The file could not be downloaded. Try again.');
  }
  if (!response.ok) throw new TransferClientError('TRANSFER_REQUEST_FAILED', 'The file could not be downloaded. It may have expired.');

  const chunks: Uint8Array[] = [];
  let done = 0;
  const reader=response.body?.getReader();
  try{
    if(reader){
      for(;;){
        const {value,done:finished}=await reader.read();if(finished)break;
        if(value.length>info.sizeBytes-done)throw mismatch();
        chunks.push(value);done+=value.length;options.onProgress?.(done,info.sizeBytes);
      }
    }else{
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(bytes.length>info.sizeBytes)throw mismatch();
      chunks.push(bytes);done=bytes.length;options.onProgress?.(done,info.sizeBytes);
    }
  }catch(error){
    if(reader)await reader.cancel().catch(()=>undefined);
    if(error instanceof TransferClientError)throw error;
    if(error instanceof DOMException&&error.name==='AbortError')throw new TransferClientError('CANCELLED','The download was cancelled. Nothing was imported.');
    throw new TransferClientError('TRANSFER_REQUEST_FAILED','The download was interrupted. Nothing was imported. Try downloading again.');
  }finally{reader?.releaseLock();}
  const blob = new Blob(chunks as BlobPart[]);
  if (blob.size !== info.sizeBytes || await sha256Hex(new Uint8Array(await blob.arrayBuffer())) !== info.sha256) {
    throw mismatch();
  }
  return { blob, fileName: info.fileName };
}

/** The real dependencies for the browser. The upload is a PUT of the form the signed upload URL expects, with progress. */
export function browserTransferDeps(): TransferClientDeps {
  return {
    fetch: (input, init) => fetch(input, init),
    online: () => navigator.onLine,
    baseUrl: '',
    upload: (target, file, { onProgress, signal }) => new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT', target.signedUrl);
      request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress?.(event.loaded, event.total); };
      request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(`upload failed (${request.status})`)));
      request.onerror = () => reject(new Error('upload failed'));
      request.onabort = () => reject(new DOMException('cancelled', 'AbortError'));
      signal?.addEventListener('abort', () => request.abort(), { once: true });
      const form = new FormData();
      form.append('cacheControl', '3600');
      form.append('', file);
      request.send(form);
    }),
  };
}
