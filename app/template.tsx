'use client';

import React from 'react';
import { usePathname, useSelectedLayoutSegments } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Page switches: the old page leaves at once and the new one fades in briefly.
 * No exit animation and no slide: keeping the exiting page on screen overlapped both pages' text and cards.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  // Key on the page Next.js actually renders, not the address bar. The offline Desk shell changes the address with
  // History while the same page stays mounted; keying on the path would mount that page twice and drop unsaved typing.
  const segments = useSelectedLayoutSegments();
  const pageKey = segments.join('/') || pathname;
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.main
      key={pageKey}
      // Same first render on server and client (the server cannot know the motion setting); reduced motion makes it instant.
      initial={{ opacity: 0.6 }}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.12, ease: 'easeOut' }}
      className="w-full flex-1 flex flex-col"
    >
      {children}
    </motion.main>
  );
}
