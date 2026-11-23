'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

const TAB_PATHS = ['/home', '/library', '/progress', '/profile'];

// From md the canvas (#app-scroll) scrolls instead of the window; phones scroll the window.
function scroller(): { top: () => number; to: (top: number) => void; target: EventTarget } {
  const canvas = document.getElementById('app-scroll');
  if (canvas && getComputedStyle(canvas).overflowY !== 'visible') {
    return { top: () => canvas.scrollTop, to: (top) => canvas.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), target: canvas };
  }
  return { top: () => window.scrollY, to: (top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), target: window };
}

export default function TabScrollRestorer() {
  const pathname = usePathname();
  const positions = useRef<Record<string, number>>({});
  const prevPathname = useRef(pathname);

  // Monitor and save scroll position continuously
  useEffect(() => {
    const { top, target } = scroller();
    const handleScroll = () => {
      if (TAB_PATHS.includes(pathname)) {
        positions.current[pathname] = top();
      }
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  // Restore scroll position when path changes
  useEffect(() => {
    if (prevPathname.current !== pathname) {
      if (TAB_PATHS.includes(pathname)) {
        const savedPosition = positions.current[pathname] ?? 0;
        
        // Wait a frame to let the new page render, then scroll instantly (0ms)
        const frameId = requestAnimationFrame(() => {
          scroller().to(savedPosition);
        });
        
        prevPathname.current = pathname;
        return () => cancelAnimationFrame(frameId);
      }
      prevPathname.current = pathname;
    }
  }, [pathname]);

  return null;
}
