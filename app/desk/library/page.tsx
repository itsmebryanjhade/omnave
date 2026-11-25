import { Metadata } from 'next';
import { LocalLibraryView } from '@/features/desk/components/LocalLibraryView';
import { DeskStorageProvider } from '@/features/desk/storage/DeskStorageProvider';
import { LibrarySkeleton } from '@/components/ds/skeleton';

export const metadata: Metadata = {
  title: 'Library on this device - Omnave',
  description: 'Search the notes, documents, flashcards, and quizzes saved on this device.',
};

// Always the local Library; the cloud Library stays at /library. No params, cookies, or fetched data.
export default function LocalLibraryPage() {
  return (
    <main className="text-[var(--ux-ink)]">
      <DeskStorageProvider mode="local" fallback={<LibrarySkeleton />}>
        <LocalLibraryView />
      </DeskStorageProvider>
    </main>
  );
}
