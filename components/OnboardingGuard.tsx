'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useUserContext } from '@/context/UserContext';
import { onboardingRedirect } from '@/features/desk/storage/authBoundary';
import { useDeskStorageMode } from '@/features/desk/storage/useDeskStorageMode';

export default function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUserContext();
  const router = useRouter();
  const pathname = usePathname();
  const mode = useDeskStorageMode();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    // Local Desk mode and unresolved mode never redirect; hosted waits for the real session check.
    const target = onboardingRedirect({ mode, user, loading, pathname });
    if (target) router.replace(target);
  }, [user, loading, pathname, router, mounted, mode]);

  return <>{children}</>;
}
