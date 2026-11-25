import { Metadata } from 'next';
import { DeskLandingController } from '@/features/desk/components/DeskLandingController';
import { DeskStorageProvider } from '@/features/desk/storage/DeskStorageProvider';
import { resolveDeskStorageMode } from '@/features/desk/storage/mode';
import { HomeSkeleton } from '@/components/ds/skeleton';

export const metadata: Metadata = {
  title: 'Study Desk - Omnave',
  description: 'Your focused study desk for notes, summaries, flashcards, and quizzes.',
};

export default async function DeskPage({ searchParams }: { searchParams: Promise<{ storage?: string | string[] }> }) {
  const query = await searchParams;
  const search = typeof query.storage === 'string' ? new URLSearchParams({ storage: query.storage }).toString() : '';
  const mode = resolveDeskStorageMode('/desk', search) ?? 'local';
  return (
    <main className="text-[var(--ux-ink)]">
      <DeskStorageProvider key={mode} mode={mode} fallback={<HomeSkeleton />}>
        <DeskLandingController />
      </DeskStorageProvider>
    </main>
  );
}
