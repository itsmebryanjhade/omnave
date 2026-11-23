import type { ManualFlashcardSet } from './flashcards/model';
import type { SavedManualQuiz } from './quizzes/model';
import type { WorkspaceDetail, WorkspaceTab } from './types';

export function resolveWorkspaceTab(requestedTab: string | null, fallback: WorkspaceTab): WorkspaceTab {
  return (['note', 'summary', 'flashcards', 'quiz', 'tutor'] as const).find((tab) => tab === requestedTab) ?? fallback;
}

export interface CreationLock {
  current: boolean;
}

export async function createNoteOnce(
  lock: CreationLock,
  createNote: () => Promise<{ id: string }>,
  navigate: (route: string) => void,
): Promise<boolean> {
  if (lock.current) return false;

  lock.current = true;
  try {
    const workspace = await createNote();
    navigate(`/desk/${workspace.id}`);
    return true;
  } finally {
    lock.current = false;
  }
}

export type WorkspaceLoadResult =
  | { status: 'ready'; workspace: WorkspaceDetail }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

export async function loadWorkspaceForDesk(
  workspaceId: string,
  loadWorkspace: (id: string) => Promise<WorkspaceDetail>,
  listSets?: (id: string) => Promise<Array<{ id: string }>>,
  getSet?: (id: string) => Promise<ManualFlashcardSet | null>,
  getQuiz?: (id: string) => Promise<SavedManualQuiz | null>,
): Promise<WorkspaceLoadResult> {
  try {
    let workspace = await loadWorkspace(workspaceId);
    if (listSets && getSet) {
      workspace = await loadFlashcardWorkspaceForDesk(workspace, listSets, getSet);
    }
    if (getQuiz && !workspace.note && workspace.lastOpenedTab === 'quiz') {
      const quiz = await getQuiz(workspace.id);
      workspace = { ...workspace, ...(quiz ? { quiz } : {}), title: !workspace.note && quiz ? quiz.title : workspace.title };
    }
    return { status: 'ready', workspace };
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      error.status === 404
    ) {
      return { status: 'not-found' };
    }

    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Failed to load study workspace',
    };
  }
}

export async function loadFlashcardWorkspaceForDesk(
  workspace: WorkspaceDetail,
  listSets: (workspaceId: string) => Promise<Array<{ id: string }>>,
  getSet: (setId: string) => Promise<ManualFlashcardSet | null>,
): Promise<WorkspaceDetail> {
  if (workspace.note || workspace.sourceType !== null || workspace.lastOpenedTab !== 'flashcards') {
    return { ...workspace, flashcardSet: null };
  }

  const [summary] = await listSets(workspace.id);
  const flashcardSet = summary ? await getSet(summary.id) : null;
  return {
    ...workspace,
    title: flashcardSet?.title ?? workspace.title,
    flashcardSet,
  };
}
