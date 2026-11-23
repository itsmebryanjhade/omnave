import type { WorkspaceDbClient } from '@/features/desk/server/workspaceService';
import type { WorkspaceTab } from '@/features/desk/types';
import type { LibraryItem } from '../types';

export const MAX_LIBRARY_SEARCH_LENGTH = 200;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORKSPACE_COLUMNS = 'id, title, created_at, updated_at, last_opened_tab, study_sources(source_type, title), manual_flashcard_sets(manual_flashcards(id)), manual_quizzes(manual_quiz_questions(id))';

export class LibraryServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'LibraryServiceError';
    this.code = code;
    this.status = status;
  }
}

interface MaterialRow {
  id: string;
  title: string;
  material_type: string;
  is_processed: boolean | null;
  flashcards: unknown;
  quizzes: unknown;
  created_at: string;
  updated_at: string;
}

interface WorkspaceRow {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  last_opened_tab: string;
  study_sources: Array<{ source_type: string; title: string }> | null;
  manual_flashcard_sets: { manual_flashcards: Array<{ id: string }> | null } | Array<{ manual_flashcards: Array<{ id: string }> | null }> | null;
  manual_quizzes: { manual_quiz_questions: Array<{ id: string }> | null } | Array<{ manual_quiz_questions: Array<{ id: string }> | null }> | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function relatedRows<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

function databaseError(error: unknown): LibraryServiceError {
  const message = isRecord(error) && typeof error.message === 'string' ? error.message : '';
  const code = isRecord(error) && typeof error.code === 'string' ? error.code : '';
  if (['42P01', 'PGRST200', 'PGRST202', 'PGRST205'].includes(code) && /manual_flashcard|manual_quiz|study_workspace/i.test(message)) {
    return new LibraryServiceError('LIBRARY_STORAGE_UNAVAILABLE', 'Library data is not available on this database yet. Apply the Study Desk migrations in Supabase, then retry.', 503);
  }
  return new LibraryServiceError('DATABASE_ERROR', 'Unable to load your Library right now.', 500);
}

function searchMatches(value: string, query: string): boolean {
  return value.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

export async function listLibraryItems(
  db: WorkspaceDbClient,
  userId: string,
  rawQuery = '',
): Promise<LibraryItem[]> {
  if (!UUID_REGEX.test(userId)) {
    throw new LibraryServiceError('INVALID_USER_ID', 'Invalid user ID');
  }

  const query = rawQuery.trim();
  if (query.length > MAX_LIBRARY_SEARCH_LENGTH) {
    throw new LibraryServiceError('INVALID_SEARCH_QUERY', 'Search text is too long.');
  }

  const materialRequest = db.from('materials')
    .select('id, title, material_type, is_processed, flashcards, quizzes, created_at, updated_at')
    .eq('user_id', userId)
    .not('status', 'in', '(FAILED,CANCELLED)')
    .order('updated_at', { ascending: false });
  const workspaceRequest = db.from('study_workspaces')
    .select(WORKSPACE_COLUMNS)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  const sourceSearchRequest = query
    ? db.from('study_sources')
      .select('workspace_id')
      .eq('user_id', userId)
      .textSearch('markdown', query, { config: 'simple', type: 'plain' })
    : Promise.resolve({ data: [], error: null });

  const [materialResult, workspaceResult, sourceSearchResult] = await Promise.all([
    materialRequest,
    workspaceRequest,
    sourceSearchRequest,
  ]);

  if (materialResult.error) throw databaseError(materialResult.error);
  if (workspaceResult.error) throw databaseError(workspaceResult.error);
  if (sourceSearchResult.error) throw databaseError(sourceSearchResult.error);

  const matchingWorkspaceIds = new Set(
    ((sourceSearchResult.data ?? []) as Array<{ workspace_id: string }>).map(({ workspace_id }) => workspace_id),
  );
  const items: LibraryItem[] = [];

  for (const rawMaterial of (materialResult.data ?? []) as unknown as MaterialRow[]) {
    if (query && !searchMatches(rawMaterial.title, query)) continue;
    items.push({
      id: rawMaterial.id,
      kind: 'material',
      title: rawMaterial.title,
      materialType: rawMaterial.material_type,
      isProcessed: rawMaterial.is_processed ?? false,
      createdAt: rawMaterial.created_at,
      updatedAt: rawMaterial.updated_at,
      flashcardCount: count(rawMaterial.flashcards),
      quizCount: count(rawMaterial.quizzes),
    });
  }

  for (const rawWorkspace of (workspaceResult.data ?? []) as unknown as WorkspaceRow[]) {
    const sources = rawWorkspace.study_sources ?? [];
    const sets = relatedRows(rawWorkspace.manual_flashcard_sets);
    const quizzes = relatedRows(rawWorkspace.manual_quizzes);
    const matchesWorkspace = !query ||
      searchMatches(rawWorkspace.title, query) ||
      sources.some((source) => searchMatches(source.title, query)) ||
      matchingWorkspaceIds.has(rawWorkspace.id);
    if (!matchesWorkspace) continue;

    items.push({
      id: rawWorkspace.id,
      kind: 'workspace',
      title: rawWorkspace.title,
      createdAt: rawWorkspace.created_at,
      updatedAt: rawWorkspace.updated_at,
      lastOpenedTab: rawWorkspace.last_opened_tab as WorkspaceTab,
      noteCount: sources.filter((source) => source.source_type === 'note').length,
      documentCount: sources.filter((source) => source.source_type === 'upload').length,
      flashcardCount: sets.reduce((total, set) => total + count(set.manual_flashcards), 0),
      quizCount: quizzes.length,
    });
  }

  return items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
