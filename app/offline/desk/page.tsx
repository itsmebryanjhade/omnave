import { Metadata } from 'next';
import { OfflineDeskRuntime } from '@/features/desk/components/OfflineDeskRuntime';

// Static, data-free boot entry: no params, searchParams, cookies, or fetched user content.
export const metadata: Metadata = {
  title: 'Study Desk - Omnave',
  description: 'Your focused study desk for notes, summaries, flashcards, and quizzes.',
};

export default function OfflineDeskPage() {
  return <OfflineDeskRuntime />;
}
