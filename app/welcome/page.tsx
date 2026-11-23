'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { OmnaveMark } from '@/components/brand/OmnaveLogo';
import { SetupFlow } from '@/components/onboarding/SetupFlow';
import { normalizeProfile, type StudyProfile } from '@/lib/studyProfile';

/** Workspace setup after sign-up. Needs a signed-in account; anyone else goes back to the landing page. */
export default function WelcomePage() {
  const router = useRouter();
  const [initial, setInitial] = useState<StudyProfile | null>(null);

  useEffect(() => {
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    supabase.auth.getUser()
      .then(({ data: { user } }) => {
        if (!user) { router.replace('/'); return; }
        // Pre-fill from the account: sign-up's name, and earlier answers when someone comes back to edit.
        const meta = user.user_metadata ?? {};
        setInitial(normalizeProfile({ name: meta.full_name || meta.name, level: meta.study_level, course: meta.course, subjects: meta.subjects, dailyGoal: 'daily_goal' in meta ? meta.daily_goal : 10 }));
      })
      .catch(() => router.replace('/'));
  }, [router]);

  if (initial === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ux-canvas)]" role="status" aria-label="Loading your setup">
        <OmnaveMark size={56} className="animate-pulse motion-reduce:animate-none" />
      </div>
    );
  }
  return <SetupFlow initial={initial} />;
}
