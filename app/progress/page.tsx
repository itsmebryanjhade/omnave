import type { Metadata } from 'next';
import { ProgressView } from '@/features/desk/components/ProgressView';

export const metadata: Metadata = {
  title: 'Progress - Omnave',
  description: 'What you studied on this device: card reviews, quiz attempts and streaks.',
};

// Progress reads only the study records saved on this device, so it needs no account.
export default function ProgressPage() {
  return <ProgressView />;
}
