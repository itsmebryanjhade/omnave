import 'server-only';

import { inngest } from '@/lib/inngest/client';
import { saveNote, type WorkspaceDbClient } from './workspaceService';
import type { SaveNoteInput, NoteSource } from '../types';
import { supabaseServer } from '@/utils/supabase/server-backend';
import { SUPPORTED_UPLOAD_EXTENSIONS, UploadServiceError, validateUpload, type CreateUploadInput } from '../uploadRules';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface UploadWorkspaceRpcResult {
  workspace: { id: string; title: string; updated_at: string; last_opened_tab: string };
  source: { id: string; workspace_id: string; original_file_path: string; conversion_status: string | null };
}

export async function createUploadWorkspace(
  db: WorkspaceDbClient,
  _userId: string,
  input: CreateUploadInput,
) {
  validateUpload(input);
  const { data, error } = await db.rpc('create_upload_workspace', {
    p_idempotency_key: input.idempotencyKey,
    p_file_name: input.fileName.trim(),
    p_file_size: input.fileSize,
    p_file_type: input.fileType.trim() || 'application/octet-stream',
  });

  if (error || !data || typeof data !== 'object') {
    const databaseMessage = error?.message ?? '';
    if (databaseMessage.includes('UPLOAD_IDEMPOTENCY_CONFLICT')) {
      throw new UploadServiceError('UPLOAD_IDEMPOTENCY_CONFLICT', 'This upload retry does not match the original file.', 409);
    }
    if (databaseMessage.includes('UPLOAD_FILE_TYPE_NOT_SUPPORTED')) {
      throw new UploadServiceError('UNSUPPORTED_FILE_TYPE', 'Choose a supported document format.');
    }
    if (databaseMessage.includes('UPLOAD_FILE_SIZE_NOT_SUPPORTED')) {
      throw new UploadServiceError('FILE_SIZE_NOT_SUPPORTED', 'Choose a file smaller than 50 MiB.');
    }
    throw new UploadServiceError('UPLOAD_WORKSPACE_CREATE_FAILED', 'Could not prepare this upload. Please try again.', 500);
  }

  const result = data as unknown as UploadWorkspaceRpcResult;
  if (!result.workspace?.id || !result.source?.id || !result.source.original_file_path) {
    throw new UploadServiceError('UPLOAD_WORKSPACE_CREATE_FAILED', 'Could not prepare this upload. Please try again.', 500);
  }

  return {
    workspace: {
      id: result.workspace.id,
      title: result.workspace.title,
      updatedAt: result.workspace.updated_at,
      lastOpenedTab: result.workspace.last_opened_tab,
      sourceType: 'upload' as const,
    },
    source: {
      id: result.source.id,
      workspaceId: result.source.workspace_id,
      originalFilePath: result.source.original_file_path,
      conversionStatus: result.source.conversion_status,
    },
  };
}

interface UploadSourceRow {
  id: string;
  workspace_id: string;
  user_id: string;
  source_type: string;
  title: string;
  markdown: string;
  version: number;
  updated_at: string;
  conversion_status: string | null;
  original_file_name: string | null;
  original_file_path: string | null;
  original_file_size: number | null;
  upload_idempotency_key: string | null;
  file_metadata: unknown;
}

async function getUploadSource(userId: string, sourceId: string): Promise<UploadSourceRow> {
  if (!UUID_REGEX.test(sourceId)) throw new UploadServiceError('INVALID_SOURCE_ID', 'Upload source not found.', 404);
  const { data, error } = await supabaseServer.from('study_sources')
    .select('id,workspace_id,user_id,source_type,title,markdown,version,updated_at,conversion_status,original_file_name,original_file_path,original_file_size,upload_idempotency_key,file_metadata')
    .eq('id', sourceId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new UploadServiceError('UPLOAD_SOURCE_LOOKUP_FAILED', 'Could not load this upload right now.', 500);
  if (!data || data.source_type !== 'upload') throw new UploadServiceError('UPLOAD_SOURCE_NOT_FOUND', 'Upload source not found.', 404);
  return data as unknown as UploadSourceRow;
}

async function verifyOriginal(source: UploadSourceRow): Promise<void> {
  const extension = source.original_file_name?.split('.').at(-1)?.toLowerCase();
  if (!extension || !SUPPORTED_UPLOAD_EXTENSIONS.has(extension)
    || !UUID_REGEX.test(source.upload_idempotency_key ?? '')
    || source.original_file_path !== `${source.user_id}/${source.upload_idempotency_key}/source.${extension}`) {
    throw new UploadServiceError('UPLOAD_SOURCE_INVALID', 'The saved original file information is invalid.', 409);
  }
  const { data, error } = await supabaseServer.storage.from('study_materials').info(source.original_file_path);
  if (error || !data) throw new UploadServiceError('UPLOAD_ORIGINAL_NOT_FOUND', 'The original file has not finished uploading yet. Retry the upload.', 409);
  if (Number(data.size) !== Number(source.original_file_size)) {
    throw new UploadServiceError('UPLOAD_ORIGINAL_SIZE_MISMATCH', 'The uploaded file does not match the saved original.', 409);
  }
}

async function runOrQueueConversion(source: UploadSourceRow, userId: string) {
  await verifyOriginal(source);
  if (source.conversion_status === 'completed') return { status: 'completed' as const };
  if (process.env.NODE_ENV !== 'production') {
    const [{ convertUploadToMarkdown, getConversionDiagnostic }, { processUploadedSource }, { createUploadConversionRepository }] = await Promise.all([
      import('./anydocConversion'),
      import('./uploadConversionService'),
      import('./uploadConversionRepository'),
    ]);
    const result = await processUploadedSource(
      source.id,
      userId,
      createUploadConversionRepository(),
      convertUploadToMarkdown,
      getConversionDiagnostic,
    );
    return result.status === 'failed'
      ? { status: 'failed' as const, code: result.code }
      : { status: result.status === 'completed' ? 'completed' as const : 'queued' as const };
  }

  await inngest.send({ name: 'desk/upload.convert', data: { sourceId: source.id, userId } });
  return { status: 'queued' as const };
}

export async function startUploadConversion(userId: string, sourceId: string) {
  const source = await getUploadSource(userId, sourceId);
  if (!['pending', 'processing', 'completed'].includes(source.conversion_status ?? '')) {
    throw new UploadServiceError('UPLOAD_NOT_READY', 'This upload cannot be converted yet. Retry it from the upload screen.', 409);
  }
  return runOrQueueConversion(source, userId);
}

export async function retryUploadConversion(userId: string, sourceId: string) {
  let source = await getUploadSource(userId, sourceId);
  if (source.conversion_status === 'failed') {
    const metadata = typeof source.file_metadata === 'object' && source.file_metadata !== null && !Array.isArray(source.file_metadata)
      ? source.file_metadata as Record<string, unknown>
      : {};
    const { data, error } = await supabaseServer.from('study_sources')
      .update({ conversion_status: 'pending', file_metadata: { ...metadata, conversion: { status: 'pending', errorCode: null, message: null } } })
      .eq('id', source.id)
      .eq('user_id', userId)
      .eq('source_type', 'upload')
      .eq('conversion_status', 'failed')
      .select('id')
      .maybeSingle();
    if (error) throw new UploadServiceError('UPLOAD_RETRY_FAILED', 'Could not retry this conversion right now.', 500);
    if (data) source = { ...source, conversion_status: 'pending' };
    else source = await getUploadSource(userId, sourceId);
  }
  if (!['pending', 'processing', 'completed'].includes(source.conversion_status ?? '')) {
    throw new UploadServiceError('UPLOAD_NOT_READY', 'This upload cannot be retried right now.', 409);
  }
  return runOrQueueConversion(source, userId);
}

export async function getOriginalDownloadUrl(userId: string, sourceId: string): Promise<string> {
  const source = await getUploadSource(userId, sourceId);
  if (!source.original_file_path) throw new UploadServiceError('UPLOAD_ORIGINAL_NOT_FOUND', 'Original file not found.', 404);
  const { data, error } = await supabaseServer.storage.from('study_materials').createSignedUrl(source.original_file_path, 60, {
    download: source.original_file_name ?? true,
  });
  if (error || !data?.signedUrl) throw new UploadServiceError('UPLOAD_ORIGINAL_NOT_FOUND', 'Could not open the original file.', 404);
  return data.signedUrl;
}

export async function saveDeskSource(db: WorkspaceDbClient, userId: string, input: SaveNoteInput): Promise<NoteSource> {
  const { data, error } = await db.from('study_sources').select('source_type')
    .eq('id', input.sourceId).eq('user_id', userId).maybeSingle();
  if (error) throw new UploadServiceError('SOURCE_LOOKUP_FAILED', 'Could not load this source right now.', 500);
  if (!data) throw new UploadServiceError('SOURCE_NOT_FOUND', 'Note source not found.', 404);
  if (data.source_type !== 'upload') return saveNote(db, userId, input);

  const source = await getUploadSource(userId, input.sourceId);
  if (source.conversion_status !== 'completed') {
    throw new UploadServiceError('SOURCE_NOT_READY', 'Wait for conversion to finish before editing this source.', 409);
  }
  const title = input.title.trim() || 'Untitled note';
  if (title.length > 255) throw new UploadServiceError('TITLE_TOO_LONG', 'Title is too long.', 400);
  if (input.markdown.length > 500_000) throw new UploadServiceError('MARKDOWN_TOO_LARGE', 'Markdown is too large to save.', 400);
  if (source.version !== input.expectedVersion) throw new UploadServiceError('SOURCE_VERSION_CONFLICT', 'Note has been modified by another edit.', 409);

  const nextVersion = source.version + 1;
  const { data: updated, error: updateError } = await supabaseServer.from('study_sources')
    .update({ title, markdown: input.markdown, version: nextVersion })
    .eq('id', source.id).eq('user_id', userId).eq('source_type', 'upload')
    .eq('conversion_status', 'completed').eq('version', input.expectedVersion)
    .select('id,workspace_id,title,markdown,version,updated_at').maybeSingle();
  if (updateError) throw new UploadServiceError('SOURCE_SAVE_FAILED', 'Could not save this source. Your edits are still here; retry to save.', 500);
  if (!updated) throw new UploadServiceError('SOURCE_VERSION_CONFLICT', 'Note has been modified by another edit.', 409);

  await supabaseServer.from('study_workspaces').update({ title, updated_at: updated.updated_at })
    .eq('id', updated.workspace_id).eq('user_id', userId);

  return {
    id: updated.id,
    workspaceId: updated.workspace_id,
    title: updated.title,
    markdown: updated.markdown,
    version: Number(updated.version),
    updatedAt: updated.updated_at,
  };
}
