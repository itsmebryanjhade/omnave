'use client';

import React, { useEffect } from 'react';
import { MARK_BOOKS, MARK_CARD } from '@/components/brand/omnaveMark';
import { SPLASH_DELAY_MS, splashExitWait } from '@/lib/bootSplash';

/**
 * Loading splash for slow first loads. It ships in the server HTML, invisible; CSS fades it in only after
 * SPLASH_DELAY_MS (styles in app/globals.css, "Loading splash"). When the app has hydrated it leaves:
 * at once if it never showed, otherwise after a short minimum so it never flashes. Shown once per page load.
 */
export function BootSplash() {
  useEffect(() => {
    // The ready state lives on <html>, outside React, so if this element is ever re-created during loading
    // it is hidden at once instead of starting its delay again.
    const root = document.documentElement;
    if (root.dataset.bootSplash) return;
    // performance.now() is the time since this page started loading.
    const wait = splashExitWait(performance.now());
    if (performance.now() < SPLASH_DELAY_MS) { root.dataset.bootSplash = 'done'; return; }
    const leave = window.setTimeout(() => { root.dataset.bootSplash = 'leaving'; }, wait);
    const done = window.setTimeout(() => { root.dataset.bootSplash = 'done'; }, wait + 300);
    return () => { window.clearTimeout(leave); window.clearTimeout(done); };
  }, []);

  return (
    <div className="boot-splash" style={{ '--boot-splash-delay': `${SPLASH_DELAY_MS}ms` } as React.CSSProperties} aria-hidden="true">
      <svg className="boot-splash-mark" width="112" height="112" viewBox="0 0 48 48">
        {MARK_BOOKS.map(({ rotate, book, pages, fill }, i) => (
          <g key={fill} className={`boot-splash-piece boot-splash-piece-${i + 1}`}>
            <g transform={rotate}>
              <rect {...book} rx="4" fill={fill} />
              <rect {...pages} rx="1.5" fill="#ffffff" />
            </g>
          </g>
        ))}
        <g className="boot-splash-piece boot-splash-piece-3">
          <g transform={MARK_CARD.rotate}>
            <path d={MARK_CARD.body.d} fill={MARK_CARD.body.fill} />
            <path d={MARK_CARD.fold.d} fill={MARK_CARD.fold.fill} />
            {MARK_CARD.lines.map(({ opacity, ...line }) => <rect key={line.y} {...line} rx="1" fill="#ffffff" opacity={opacity} />)}
          </g>
        </g>
      </svg>
      <div className="boot-splash-bar"><span /></div>
    </div>
  );
}
