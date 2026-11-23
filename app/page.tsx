'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import InstallGuideModal from '@/components/InstallGuideModal';
import { OmnaveMark } from '@/components/brand/OmnaveLogo';
import {
  Control, Faq, Features, FinalCta, Hero, HowItWorks, InstallSection, LandingFooter, LandingNav,
} from '@/components/landing/LandingSections';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function LandingPage() {
  const router = useRouter();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // Signed-in visitors go straight to Home.
  useEffect(() => {
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    supabase.auth.getSession()
      .then(({ data: { session } }) => { if (session) router.replace('/desk'); else setHasSession(false); })
      .catch(() => setHasSession(false));
  }, [router]);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after mount
    setInstalled(standalone);
    const onPrompt = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // Sign-in and sign-up are their own pages.
  const openAuth = (mode: 'login' | 'signup') => (mode === 'login' ? router.push('/login') : router.push('/signup'));

  const install = async () => {
    if (!installPrompt) { setShowInstallGuide(true); return; } // iOS and browsers without the prompt get instructions
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') { setInstallPrompt(null); setInstalled(true); }
  };

  if (hasSession === null) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ux-canvas)]" role="status" aria-label="Loading Omnave">
        <OmnaveMark size={64} className="animate-pulse motion-reduce:animate-none" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--ux-canvas)] text-[var(--ux-ink)] antialiased">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-[var(--ux-surface)] focus:px-4 focus:py-2">Skip to content</a>
      <LandingNav onSignIn={() => openAuth('login')} onSignUp={() => openAuth('signup')} />
      <main id="main">
        <Hero onSignUp={() => openAuth('signup')} />
        <HowItWorks />
        <Features />
        <Control />
        <InstallSection onInstall={() => void install()} installed={installed} />
        <Faq />
        <FinalCta onSignUp={() => openAuth('signup')} onSignIn={() => openAuth('login')} />
      </main>
      <LandingFooter onSignIn={() => openAuth('login')} onSignUp={() => openAuth('signup')} />
      <InstallGuideModal isOpen={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  );
}
