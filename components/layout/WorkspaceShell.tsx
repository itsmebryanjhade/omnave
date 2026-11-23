'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Header from '../Header';
import BottomNav from '../BottomNav';
import OfflineBanner from '../OfflineBanner';
import DesktopSidebar from '../navigation/DesktopSidebar';
import { PAGE_CONTAINER } from './pageContainer';
import { pageProvidesHeader } from '@/lib/navigation/appNavigation';
import { useAssessmentGuard } from '@/context/AssessmentContext';

export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const { isAssessmentActive } = useAssessmentGuard();

  // Safely check URL state on the client side without calling useSearchParams() to prevent Next.js layout compile-time bailout
  const [isQuizActiveUrl, setIsQuizActiveUrl] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsQuizActiveUrl(params.get('quizActive') === 'true');
    }
  }, [pathname]);

  // Combine hoisted global context state and URL query parameter state, scoped strictly to the lesson route
  const isQuizActive = pathname.startsWith('/lesson/') && (isAssessmentActive || isQuizActiveUrl);

  // Exclude landing page and onboarding welcome page from standard shell layout
  const isOuterRoute =
    pathname === '/' ||
    pathname === '/welcome' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    ['/privacy', '/terms', '/support'].includes(pathname);

  if (isOuterRoute) {
    return (
      <div className="relative z-10 w-full min-h-screen flex flex-col bg-white">
        <OfflineBanner />
        <div className="flex-1 w-full flex flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div
      className="relative z-10 w-full min-h-screen flex flex-col pb-[env(safe-area-inset-bottom)] pwa-safe-root bg-[var(--ux-canvas)] md:h-screen md:overflow-hidden"
    >
      <OfflineBanner />

      {/* White sidebar on the left (md and up). It carries the curve, rounding into the cream canvas; the whole frame
          behind it is cream, so its rounded corners only ever show canvas. */}
      {!isQuizActive && <DesktopSidebar pathname={pathname} />}

      {/* The canvas: from md it fills the window right of the sidebar as a plain rectangle and stays put;
          only its content scrolls (phones keep normal page scrolling). */}
      <div id="app-scroll" className="flex-1 min-w-0 flex flex-col md:ml-[88px] lg:ml-[232px] md:h-screen md:overflow-y-auto md:overscroll-contain">
        {/* Soft top and bottom edges: content blurs and fades into the canvas edge instead of being cut off. They take
            no space (negative margins) and only cover the canvas padding while at rest. Desktop canvas only. */}
        <div aria-hidden="true" className="canvas-edge canvas-edge-top pointer-events-none sticky top-0 z-40 -mb-7 hidden h-7 shrink-0 md:block" />
        {/* 1. FIXED HEADER AREA - Hidden during active quiz takeover */}
        {!isQuizActive && !pageProvidesHeader(pathname) && (
          <div className="relative z-50">
            <React.Suspense
              fallback={
                <div
                  className="w-full relative z-50 flex-none pb-6 animate-pulse"
                  style={{ paddingTop: 'calc(env(safe-area-inset-top) + 48px)' }}
                />
              }
            >
              <Header />
            </React.Suspense>
          </div>
        )}

        {/* 2. THE SCROLLABLE MAIN CANVAS */}
        <div
          className={`flex-1 ${PAGE_CONTAINER} pt-8 relative z-10 flex flex-col transition-all duration-200 ${
            isQuizActive ? 'pb-8' : 'pb-[120px] md:pb-12'
          }`}
        >
          <React.Suspense
            fallback={
              <div className="flex-1 w-full flex items-center justify-center min-h-[300px]">
                <div className="animate-spin w-8 h-8 border-4 border-[#6949a8] border-t-transparent rounded-full" />
              </div>
            }
          >
            {children}
          </React.Suspense>
        </div>
        <div aria-hidden="true" className="canvas-edge canvas-edge-bottom pointer-events-none sticky bottom-0 z-40 -mt-7 hidden h-7 shrink-0 md:block" />
      </div>

      {/* 3. GLOBAL HUDS - Hidden during active quiz takeover */}
      {!isQuizActive && <BottomNav />}
    </div>
  );
}
