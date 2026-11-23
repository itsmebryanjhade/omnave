import { filterLibraryItems } from '#library-model';
import type { LibraryFilter, LibraryWorkspace } from '../../library/types';

// Pure listing and search over the local Library. Hosted items never appear here.

/** shortcut: only the first 50,000 characters of a note are searched, so one huge note cannot slow every search; raise it or add an index if users hit the limit. */
export const SEARCH_TEXT_LIMIT = 50_000;

export interface LocalLibraryData {
  workspaces: Array<{
    id: string; title: string; updatedAt: string; lastOpenedTab: LibraryWorkspace['lastOpenedTab'];
    sourceType: 'note' | 'upload' | null; note: { markdown: string } | null;
  }>;
  flashcardSets: Array<{ workspaceId: string; cards: unknown[] }>;
  quizzes: Array<{ workspaceId: string }>;
}

export interface LocalLibraryEntry { item: LibraryWorkspace; searchText: string }

export function normalizeSearchText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function buildLocalLibraryEntries(data: LocalLibraryData): LocalLibraryEntry[] {
  const cards = new Map<string, number>();
  for (const set of data.flashcardSets) cards.set(set.workspaceId, (cards.get(set.workspaceId) ?? 0) + set.cards.length);
  const quizzes = new Map<string, number>();
  for (const quiz of data.quizzes) quizzes.set(quiz.workspaceId, (quizzes.get(quiz.workspaceId) ?? 0) + 1);

  return data.workspaces.map((workspace) => ({
    item: {
      kind: 'workspace',
      id: workspace.id,
      title: workspace.title,
      // The local record keeps a single timestamp, so it stands in for the creation date.
      createdAt: workspace.updatedAt,
      updatedAt: workspace.updatedAt,
      lastOpenedTab: workspace.lastOpenedTab,
      noteCount: workspace.sourceType === 'note' ? 1 : 0,
      documentCount: workspace.sourceType === 'upload' ? 1 : 0,
      flashcardCount: cards.get(workspace.id) ?? 0,
      quizCount: quizzes.get(workspace.id) ?? 0,
    },
    searchText: normalizeSearchText(`${workspace.title}\n${(workspace.note?.markdown ?? '').slice(0, SEARCH_TEXT_LIMIT)}`),
  }));
}

/** Items matching the filter and every word of the query, newest first. */
export function searchLocalLibrary(entries: LocalLibraryEntry[], { filter, query }: { filter: LibraryFilter; query: string }): LibraryWorkspace[] {
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  const matching = entries.filter(({ searchText }) => words.every((word) => searchText.includes(word)));
  const filtered = new Set(filterLibraryItems(matching.map(({ item }) => item), filter));
  return matching
    .map(({ item }) => item)
    .filter((item) => filtered.has(item))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}
