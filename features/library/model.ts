import type { LibraryFilter, LibraryItem } from './types';

export function filterLibraryItems(items: LibraryItem[], filter: LibraryFilter): LibraryItem[] {
  if (filter === 'all') return items;
  return items.filter((item) => {
    if (filter === 'documents') return item.kind === 'material' || item.documentCount > 0;
    if (filter === 'notes') return item.kind === 'workspace' && item.noteCount > 0;
    if (filter === 'flashcards') return item.flashcardCount > 0;
    return item.quizCount > 0;
  });
}

export function formatLibraryRelationships(item: LibraryItem): string[] {
  const relationships: string[] = [];
  if (item.kind === 'workspace' && item.noteCount > 0) {
    relationships.push(`${item.noteCount} ${item.noteCount === 1 ? 'note' : 'notes'}`);
  }
  if (item.kind === 'workspace' && item.documentCount > 0) {
    relationships.push(`${item.documentCount} ${item.documentCount === 1 ? 'document' : 'documents'}`);
  }
  if (item.flashcardCount > 0) {
    relationships.push(`${item.flashcardCount} ${item.flashcardCount === 1 ? 'card' : 'cards'}`);
  }
  if (item.quizCount > 0) {
    relationships.push(`${item.quizCount} ${item.quizCount === 1 ? 'quiz' : 'quizzes'}`);
  }
  return relationships;
}
