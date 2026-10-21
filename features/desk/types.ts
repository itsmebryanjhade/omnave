export type WorkspaceTab = 'note' | 'summary' | 'flashcards' | 'quiz' | 'tutor';

export type SaveState = 'saved' | 'dirty' | 'saving' | 'offline' | 'conflict' | 'error';

export interface NoteSource {
  id: string;
  workspaceId: string;
  title: string;
  markdown: string;
  version: number;
  updatedAt: string;
}

export interface WorkspaceSummary {
  id: string;
  title: string;
  updatedAt: string;
  lastOpenedTab: WorkspaceTab;
  sourceType: 'note' | 'upload' | null;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  note: NoteSource | null;
}

export interface CreateNoteInput {
  title?: string;
  markdown?: string;
}

export interface SaveNoteInput {
  sourceId: string;
  expectedVersion: number;
  title: string;
  markdown: string;
}
