import type { SupabaseClient } from '@supabase/supabase-js';
import { quotaError, TransferError, type TransferInput } from '#transfer-rules';
import type { TransferRow, TransferStore } from '#transfer-service';

// The Supabase side of account transfer. It runs with the signed-in user's own session, so row-level security and the
// storage policies apply; every query also filters by the owner explicitly rather than relying on that alone.

const BUCKET = 'study_transfers';
const COLUMNS = 'id, file_name, size_bytes, sha256, package_schema_version, workspace_count, record_count, original_count, includes_history, status, storage_path, created_at, expires_at, completed_at';

type Raw = Record<string, unknown>;

const toRow = (raw: Raw): TransferRow => ({
  id: raw.id as string, fileName: raw.file_name as string, sizeBytes: Number(raw.size_bytes), sha256: raw.sha256 as string,
  schemaVersion: raw.package_schema_version as number, workspaceCount: raw.workspace_count as number, recordCount: raw.record_count as number,
  originalCount: raw.original_count as number, includesHistory: raw.includes_history as boolean, status: raw.status as 'pending' | 'ready',
  storagePath: raw.storage_path as string, createdAt: raw.created_at as string, expiresAt: raw.expires_at as string, completedAt: (raw.completed_at as string | null) ?? null,
});

function fromDatabase(error: { message: string }): Error {
  if (error.message.includes('TRANSFER_QUOTA_COUNT')) return quotaError('TRANSFER_QUOTA_COUNT');
  if (error.message.includes('TRANSFER_QUOTA_BYTES')) return quotaError('TRANSFER_QUOTA_BYTES');
  if (error.message.includes('TRANSFER_OBJECT_MISSING')) return new TransferError('TRANSFER_UPLOAD_INCOMPLETE', 'The upload did not finish. Send the file again.', 409);
  if (error.message.includes('TRANSFER_EXPIRED')) return new TransferError('TRANSFER_NOT_FOUND', 'Transfer not found.', 404);
  return new Error(error.message);
}

export function createTransferStore(client: unknown, userId: string): TransferStore {
  const supabase = client as SupabaseClient;
  const table = () => supabase.from('study_transfers');
  return {
    async listOwn() {
      const { data, error } = await table().select(COLUMNS).eq('user_id', userId).order('created_at', { ascending: false });
      if (error) throw fromDatabase(error);
      return (data as unknown as Raw[]).map(toRow);
    },
    async getOwn(id) {
      const { data, error } = await table().select(COLUMNS).eq('id', id).eq('user_id', userId).maybeSingle();
      if (error) throw fromDatabase(error);
      return data ? toRow(data as unknown as Raw) : null;
    },
    async insert(input: TransferInput) {
      const { data, error } = await table().insert({
        user_id: userId, file_name: input.fileName, size_bytes: input.sizeBytes, sha256: input.sha256, package_schema_version: input.schemaVersion,
        workspace_count: input.workspaceCount, record_count: input.recordCount, original_count: input.originalCount, includes_history: input.includesHistory,
      }).select(COLUMNS).single();
      if (error) throw fromDatabase(error);
      return toRow(data as unknown as Raw);
    },
    async markReady(id) {
      const { data, error } = await table().update({ status: 'ready' }).eq('id', id).eq('user_id', userId).eq('status', 'pending').select(COLUMNS).single();
      if (error) throw fromDatabase(error);
      return toRow(data as unknown as Raw);
    },
    async deleteRow(id) {
      const { error } = await table().delete().eq('id', id).eq('user_id', userId);
      if (error) throw fromDatabase(error);
    },
    async removeObject(path) {
      if (!path.startsWith(`${userId}/`) || path.includes('..')) throw new Error('Refusing to remove a file outside the account folder.');
      const { error } = await supabase.storage.from(BUCKET).remove([path]);
      if (error) throw new Error(error.message);
    },
    async signUpload(path) {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw new Error(error.message);
      return { path: data.path, token: data.token, signedUrl: data.signedUrl };
    },
    async signDownload(path, seconds) {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, seconds);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  };
}
