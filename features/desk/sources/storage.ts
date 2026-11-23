import { read, transaction } from '#local-db';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { attachmentFields, isAttachable, updateSourceAttachments, type AttachedSource } from '#workspace-sources';
import type { WorkspaceDetail } from '../types';

export interface SourceCandidate { workspaceId: string; noteId: string; title: string; version: number }
export interface WorkspaceSourceView { attachedSources: AttachedSource[]; version: number; candidates: SourceCandidate[] }
export interface WorkspaceSourceStorage {
  load(workspaceId: string): Promise<WorkspaceSourceView>;
  save(workspaceId: string, selectedIds: string[], expectedVersion: number, refreshId?: string): Promise<WorkspaceSourceView>;
}

function view(workspace: WorkspaceDetail, candidates: WorkspaceDetail[]): WorkspaceSourceView {
  const fields = attachmentFields(workspace);
  return {
    attachedSources: fields.attachedSources ?? [], version: fields.sourcesVersion ?? 0,
    candidates: candidates.filter(source => source.id !== workspace.id && isAttachable(source)).map(source => ({
      workspaceId: source.id, noteId: source.note!.id, title: source.note!.title, version: source.note!.version,
    })).sort((a,b) => a.title.localeCompare(b.title)),
  };
}

export function createWorkspaceSources(libraryId: string): WorkspaceSourceStorage {
  const run = (workspaceId: string, change?: { ids: string[]; version: number; refreshId?: string }) => {
    if (!isValidNoteId(workspaceId)) return Promise.reject(new LocalNoteError('INVALID_WORKSPACE_ID', 'Choose a valid workspace.'));
    return transaction<WorkspaceSourceView>(['workspaces'], change ? 'readwrite' : 'readonly', (tx,result,abort) => {
      const store = tx.objectStore('workspaces');
      read(store.get([libraryId,workspaceId]), (workspace: WorkspaceDetail | undefined) => {
        if (!workspace) throw new LocalNoteError('WORKSPACE_NOT_FOUND', 'This workspace is not in the local Library.', 404);
        read(store.index('library').getAll(libraryId), (available: WorkspaceDetail[]) => {
          const next = change ? updateSourceAttachments(workspace,available,change.ids,change.version,new Date().toISOString(),change.refreshId) : workspace;
          if (change) store.put(next);
          result(view(next,available));
        },abort);
      },abort);
    });
  };
  return { load: id => run(id), save: (id,ids,version,refreshId) => run(id,{ids,version,refreshId}) };
}
