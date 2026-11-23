import type { WorkspaceTab } from '@/features/desk/types';

export type LibraryFilter = 'all' | 'notes' | 'documents' | 'flashcards' | 'quizzes';

interface LibraryItemBase {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  flashcardCount: number;
  quizCount: number;
}

export interface LibraryMaterial extends LibraryItemBase {
  kind: 'material';
  materialType: string;
  isProcessed: boolean;
}

export interface LibraryWorkspace extends LibraryItemBase {
  kind: 'workspace';
  lastOpenedTab: WorkspaceTab;
  noteCount: number;
  documentCount: number;
}

export type LibraryItem = LibraryMaterial | LibraryWorkspace;
