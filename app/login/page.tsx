import type { Metadata } from 'next';
import { AuthPage } from '@/components/auth/AuthPage';

export const metadata: Metadata = { title: 'Sign in - Omnave', description: 'Sign in to your Omnave study workspace.' };

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
