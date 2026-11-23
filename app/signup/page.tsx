import type { Metadata } from 'next';
import { AuthPage } from '@/components/auth/AuthPage';

export const metadata: Metadata = { title: 'Create your free account - Omnave', description: 'Create a free Omnave account: notes, flashcards and practice quizzes, saved on your device.' };

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
