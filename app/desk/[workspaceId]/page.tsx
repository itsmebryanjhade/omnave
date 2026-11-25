import { Metadata } from 'next';
import { NoteWorkspaceController } from '@/features/desk/components/NoteWorkspaceController';
import { DeskStorageProvider } from '@/features/desk/storage/DeskStorageProvider';
import { resolveDeskStorageMode } from '@/features/desk/storage/mode';
import { WorkspaceSkeleton } from '@/components/ds/skeleton';

interface WorkspacePageProps {
  params: Promise<{
    workspaceId: string;
  }>;
  searchParams: Promise<{
    tab?: string | string[];
    storage?: string | string[];
  }>;
}

export const metadata: Metadata = {
  title: 'Workspace - Study Desk',
  description: 'Focused study workspace note editor and learning tools.',
};

export default async function WorkspacePage({ params, searchParams }: WorkspacePageProps) {
  const [{ workspaceId }, query] = await Promise.all([params, searchParams]);
  const requestedTab = Array.isArray(query.tab) ? query.tab[0] ?? null : query.tab ?? null;
  const search = typeof query.storage === 'string' ? new URLSearchParams({ storage: query.storage }).toString() : '';
  const mode = resolveDeskStorageMode(`/desk/${workspaceId}`, search) ?? 'local';

  return (
    <main className="flex flex-1 flex-col text-[var(--ux-ink)]">
      <DeskStorageProvider key={mode} mode={mode} fallback={<WorkspaceSkeleton />}>
        <NoteWorkspaceController key={workspaceId} workspaceId={workspaceId} requestedTab={requestedTab} />
      </DeskStorageProvider>
    </main>
  );
}
