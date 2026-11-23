import type {
  CreateNoteInput,
  NoteSource,
  SaveNoteInput,
  WorkspaceDetail,
  WorkspaceSummary,
  WorkspaceTab,
} from '../types';
import type { createUserServerClient } from '@/utils/supabase/server';
import { MAX_TITLE_LENGTH, MAX_MARKDOWN_LENGTH } from '#note-model';

export type WorkspaceDbClient = Awaited<ReturnType<typeof createUserServerClient>>;

export { MAX_TITLE_LENGTH, MAX_MARKDOWN_LENGTH };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: string): boolean {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

export class WorkspaceServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    status = 400,
  ) {
    super(message);
    this.name = 'WorkspaceServiceError';
    this.code = code;
    this.status = status;
  }
}

interface WorkspaceQueryRow {
  id: string;
  title: string;
  updated_at: string;
  last_opened_tab: string;
  study_sources?: Array<{ source_type?: string | null }> | null;
  source_type?: string | null;
}

interface CreateWorkspaceRpcResult {
  workspace: {
    id: string;
    title: string;
    updated_at: string;
    last_opened_tab: string;
  };
  source: {
    id: string;
    workspace_id: string;
    title: string;
    markdown: string;
    version: number | string;
    updated_at: string;
  };
}

interface UpdateSourceRpcResult {
  id: string;
  workspace_id: string;
  title: string;
  markdown: string;
  version: number | string;
  updated_at: string;
}

export async function listRecentWorkspaces(
  db: WorkspaceDbClient,
  userId: string,
  limit = 8,
): Promise<WorkspaceSummary[]> {
  if (!isValidUuid(userId)) {
    throw new WorkspaceServiceError('INVALID_USER_ID', 'Invalid user ID', 400);
  }

  const clampedLimit = Math.max(1, Math.min(Number.isFinite(limit) ? Math.floor(limit) : 8, 50));

  const { data, error } = await db
    .from('study_workspaces')
    .select('id, title, updated_at, last_opened_tab, study_sources(source_type)')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(clampedLimit);

  if (error) {
    throw new WorkspaceServiceError('DATABASE_ERROR', 'Failed to retrieve recent workspaces', 500);
  }

  const rows = (data as unknown as WorkspaceQueryRow[] | null) ?? [];

  return rows.map((row) => {
    const sources = Array.isArray(row.study_sources) ? row.study_sources : [];
    const sourceType = sources[0]?.source_type ?? (row.source_type ?? null);
    return {
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      lastOpenedTab: row.last_opened_tab as WorkspaceTab,
      sourceType: (sourceType as 'note' | 'upload') ?? null,
    };
  });
}

export async function createNoteWorkspace(
  db: WorkspaceDbClient,
  userId: string,
  input: CreateNoteInput,
): Promise<WorkspaceDetail> {
  if (!isValidUuid(userId)) {
    throw new WorkspaceServiceError('INVALID_USER_ID', 'Invalid user ID', 400);
  }

  const trimmedTitle = input.title?.trim();
  const normalizedTitle = trimmedTitle && trimmedTitle.length > 0 ? trimmedTitle : 'Untitled note';
  if (normalizedTitle.length > MAX_TITLE_LENGTH) {
    throw new WorkspaceServiceError(
      'TITLE_TOO_LONG',
      `Title exceeds maximum allowed length of ${MAX_TITLE_LENGTH} characters`,
      400,
    );
  }

  const normalizedMarkdown = input.markdown ?? '';
  if (normalizedMarkdown.length > MAX_MARKDOWN_LENGTH) {
    throw new WorkspaceServiceError(
      'MARKDOWN_TOO_LARGE',
      `Markdown exceeds maximum allowed size of ${MAX_MARKDOWN_LENGTH} characters`,
      400,
    );
  }

  const { data, error } = await db.rpc('create_note_workspace', {
    p_title: normalizedTitle,
    p_markdown: normalizedMarkdown,
  });

  if (error || !data) {
    throw new WorkspaceServiceError('DATABASE_ERROR', 'Failed to create workspace', 500);
  }

  const rpcResult = data as unknown as CreateWorkspaceRpcResult;
  const ws = rpcResult.workspace;
  const src = rpcResult.source;

  return {
    id: ws.id,
    title: ws.title,
    updatedAt: ws.updated_at,
    lastOpenedTab: ws.last_opened_tab as WorkspaceTab,
    sourceType: 'note',
    note: {
      id: src.id,
      workspaceId: src.workspace_id,
      title: src.title,
      markdown: src.markdown,
      version: Number(src.version),
      updatedAt: src.updated_at,
    },
  };
}

export async function getWorkspace(
  db: WorkspaceDbClient,
  userId: string,
  workspaceId: string,
): Promise<WorkspaceDetail | null> {
  if (!isValidUuid(userId)) {
    throw new WorkspaceServiceError('INVALID_USER_ID', 'Invalid user ID', 400);
  }
  if (!isValidUuid(workspaceId)) {
    throw new WorkspaceServiceError('INVALID_WORKSPACE_ID', 'Invalid workspace ID', 400);
  }

  const { data: ws, error: wsError } = await db
    .from('study_workspaces')
    .select('id, title, updated_at, last_opened_tab, user_id')
    .eq('id', workspaceId)
    .eq('user_id', userId)
    .maybeSingle();

  if (wsError) {
    throw new WorkspaceServiceError('DATABASE_ERROR', 'Failed to retrieve workspace', 500);
  }

  if (!ws) {
    return null;
  }

  const { data: sources, error: srcError } = await db
    .from('study_sources')
    .select('id, workspace_id, title, markdown, version, updated_at, source_type, conversion_status, file_metadata, original_file_name')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1);

  if (srcError) {
    throw new WorkspaceServiceError('DATABASE_ERROR', 'Failed to retrieve note source', 500);
  }

  const primarySource = sources?.[0] ?? null;
  const fileMetadata = primarySource?.file_metadata;
  const conversion = typeof fileMetadata === 'object' && fileMetadata !== null && 'conversion' in fileMetadata
    ? fileMetadata.conversion
    : null;

  return {
    id: ws.id,
    title: ws.title,
    updatedAt: ws.updated_at,
    lastOpenedTab: ws.last_opened_tab as WorkspaceTab,
    sourceType: (primarySource?.source_type as 'note' | 'upload') ?? null,
    note: primarySource
      ? {
          id: primarySource.id,
          workspaceId: primarySource.workspace_id,
          title: primarySource.title,
          markdown: primarySource.markdown,
          version: Number(primarySource.version),
          updatedAt: primarySource.updated_at,
          conversionStatus: primarySource.conversion_status as NoteSource['conversionStatus'],
          conversionErrorCode: typeof conversion === 'object' && conversion !== null && 'errorCode' in conversion && typeof conversion.errorCode === 'string'
            ? conversion.errorCode
            : null,
          conversionMessage: typeof conversion === 'object' && conversion !== null && 'message' in conversion && typeof conversion.message === 'string'
            ? conversion.message
            : null,
          originalFileName: primarySource.original_file_name,
        }
      : null,
  };
}

export async function saveNote(
  db: WorkspaceDbClient,
  userId: string,
  input: SaveNoteInput,
): Promise<NoteSource> {
  if (!isValidUuid(userId)) {
    throw new WorkspaceServiceError('INVALID_USER_ID', 'Invalid user ID', 400);
  }
  if (!isValidUuid(input.sourceId)) {
    throw new WorkspaceServiceError('INVALID_SOURCE_ID', 'Invalid source ID', 400);
  }
  if (
    typeof input.expectedVersion !== 'number' ||
    !Number.isInteger(input.expectedVersion) ||
    input.expectedVersion < 1
  ) {
    throw new WorkspaceServiceError('INVALID_VERSION', 'Expected version must be a positive integer', 400);
  }

  const trimmedTitle = input.title?.trim();
  const normalizedTitle = trimmedTitle && trimmedTitle.length > 0 ? trimmedTitle : 'Untitled note';
  if (normalizedTitle.length > MAX_TITLE_LENGTH) {
    throw new WorkspaceServiceError(
      'TITLE_TOO_LONG',
      `Title exceeds maximum allowed length of ${MAX_TITLE_LENGTH} characters`,
      400,
    );
  }

  const normalizedMarkdown = input.markdown ?? '';
  if (normalizedMarkdown.length > MAX_MARKDOWN_LENGTH) {
    throw new WorkspaceServiceError(
      'MARKDOWN_TOO_LARGE',
      `Markdown exceeds maximum allowed size of ${MAX_MARKDOWN_LENGTH} characters`,
      400,
    );
  }

  const { data, error } = await db.rpc('update_note_source', {
    p_source_id: input.sourceId,
    p_expected_version: input.expectedVersion,
    p_title: normalizedTitle,
    p_markdown: normalizedMarkdown,
  });

  if (error) {
    if (error.message?.includes('SOURCE_VERSION_CONFLICT') || error.code === 'P0001') {
      throw new WorkspaceServiceError(
        'SOURCE_VERSION_CONFLICT',
        'Note has been modified by another edit',
        409,
      );
    }
    if (error.message?.includes('SOURCE_NOT_FOUND') || error.code === 'P0002') {
      throw new WorkspaceServiceError('SOURCE_NOT_FOUND', 'Note source not found', 404);
    }
    throw new WorkspaceServiceError('DATABASE_ERROR', 'Failed to save note', 500);
  }

  if (!data) {
    throw new WorkspaceServiceError('SOURCE_NOT_FOUND', 'Note source not found', 404);
  }

  const updatedRow = data as unknown as UpdateSourceRpcResult;

  return {
    id: updatedRow.id,
    workspaceId: updatedRow.workspace_id,
    title: updatedRow.title,
    markdown: updatedRow.markdown,
    version: Number(updatedRow.version),
    updatedAt: updatedRow.updated_at,
  };
}
