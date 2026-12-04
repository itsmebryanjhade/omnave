'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Check, Flame, Sparkles,
} from 'lucide-react';
import { LiveDemo } from './LiveDemo';
import { FeatureMarquee } from './FeatureMarquee';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const PRIMARY = `inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--ux-brand)] px-6 text-base font-semibold text-white shadow-[0_10px_24px_rgba(105,73,168,0.28)] transition-transform hover:-translate-y-0.5 hover:bg-[var(--ux-brand-hover)] motion-reduce:transform-none ${FOCUS}`;
const SECONDARY = `inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-6 text-base font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] ${FOCUS}`;
const TINT = {
  notes: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]',
  cards: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',
  quiz: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]',
  summary: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]',
  import: 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]',
} as const;

// The floating navigation bar lives in its own file.
export { LandingNav } from './Nav';

// The headline's last word cycles through what your notes become, each in its tool's colour.
const ROTATING_WORDS = [
  { word: 'flashcards', tint: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]' },
  { word: 'practice quizzes', tint: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]' },
  { word: 'summaries', tint: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]' },
] as const;

function RotatingWord() {
  const reduce = useReducedMotion();
  const [index, setIndex] = React.useState(0);
  React.useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % ROTATING_WORDS.length), 2400);
    return () => window.clearInterval(timer);
  }, [reduce]);
  const { word, tint } = ROTATING_WORDS[index];
  return (
    <span aria-hidden="true" className="relative my-[0.12em] inline-flex h-[1.22em] items-center overflow-hidden align-bottom">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={word}
          className={`inline-block whitespace-nowrap rounded-2xl px-3 leading-[1.15] sm:rounded-3xl ${tint}`}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          {word}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Decorative backdrop: tool-tinted glows that drift slowly over a faint dot grid. */
function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 [background-image:radial-gradient(var(--ux-border)_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,#000,transparent)]" />
      <div className="landing-float absolute -left-24 top-10 h-80 w-80 rounded-full bg-[var(--ux-notes-bg)] blur-3xl" />
      <div className="landing-float absolute right-[-6rem] top-24 h-[26rem] w-[26rem] rounded-full bg-[var(--ux-cards-bg)] blur-3xl [animation-delay:-3s]" />
      <div className="landing-float absolute bottom-24 left-1/3 h-72 w-72 rounded-full bg-[var(--ux-quiz-bg)] opacity-70 blur-3xl [animation-delay:-6s]" />
      <div className="landing-float absolute bottom-40 right-1/4 h-56 w-56 rounded-full bg-[var(--ux-summary-bg)] opacity-70 blur-3xl [animation-delay:-4s]" />
    </div>
  );
}

/** A small floating study moment beside the demo (decorative sample UI). */
function FloatingChip({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div aria-hidden="true" className={`landing-float absolute z-10 hidden items-center gap-2 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-sm font-semibold text-[var(--ux-ink)] shadow-[0_12px_30px_rgba(40,28,70,0.12)] sm:flex ${className}`}>
      {children}
    </div>
  );
}

export function Hero({ onSignUp }: { onSignUp: () => void }) {
  const reduce = useReducedMotion();
  const fade = (delay: number) => (reduce ? {} : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay } });
  return (
    <div className="relative isolate">
      <HeroBackdrop />
      <section aria-labelledby="hero-title" className="mx-auto grid w-full max-w-7xl lg:max-w-[min(80rem,84vw)] items-center gap-12 px-5 pb-10 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-14 lg:pb-14 lg:pt-20">
        {/* min-w-0: a long rotating word must never widen the column past the screen. */}
        <div className="min-w-0">
          <motion.p {...fade(0)} className="m-0 inline-flex items-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)]/80 px-3 py-1.5 text-sm font-medium text-[var(--ux-ink)] backdrop-blur">
            <Sparkles className="h-4 w-4 text-[var(--ux-brand)]" aria-hidden="true" /> Free study workspace for students
          </motion.p>
          <motion.h1 {...fade(0.05)} id="hero-title" className="m-0 mt-6 text-[34px] font-semibold leading-[1.18] tracking-tight text-[var(--ux-ink)] min-[400px]:text-[38px] sm:text-[56px] lg:text-[clamp(40px,3.5vw,54px)]">
            <span className="sr-only">Turn your notes into flashcards, practice quizzes and summaries that stick.</span>
            <span aria-hidden="true">Turn your notes into</span>
            <br aria-hidden="true" />
            <RotatingWord />
            <br aria-hidden="true" />
            <span aria-hidden="true">that <span className="relative whitespace-nowrap text-[var(--ux-brand)]">stick.<svg className="absolute -bottom-2 left-0 h-3 w-full text-[var(--ux-brand)]/40" viewBox="0 0 100 12" preserveAspectRatio="none"><path d="M2 9 C 30 2, 70 2, 98 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></span>
          </motion.h1>
          <motion.p {...fade(0.1)} className="m-0 mt-7 max-w-lg text-lg leading-8 text-[var(--ux-muted)]">
            Write or import your notes. Omnave helps you turn them into cards and quizzes, then keeps you reviewing until it sticks.
          </motion.p>
          <motion.div {...fade(0.15)} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={onSignUp} className={PRIMARY}>Create free account <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
            <a href="#how-it-works" className={SECONDARY}>See how it works</a>
          </motion.div>
          <motion.ul {...fade(0.2)} className="m-0 mt-6 flex flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-[var(--ux-muted)]">
            {['Free to start', 'Saved on your device', 'Nothing generated unless you ask'].map((point) => (
              <li key={point} className="flex list-none items-center gap-1.5"><Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />{point}</li>
            ))}
          </motion.ul>
        </div>
        <motion.div className="relative min-w-0" {...(reduce ? {} : { initial: { opacity: 0, y: 24, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { duration: 0.6, delay: 0.15 } })}>
          <FloatingChip className="-left-10 -top-12 [animation-delay:-2s]">
            <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${TINT.cards}`}><Flame className="h-4 w-4" /></span> 3-day streak
          </FloatingChip>
          <FloatingChip className="-bottom-4 -right-4 [animation-delay:-5s]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Check className="h-4 w-4" /></span> Correct!
          </FloatingChip>
          <LiveDemo />
          <p className="m-0 mt-5 text-center text-sm text-[var(--ux-muted)]">Try it: flip a card, rate it, or answer the quiz.</p>
        </motion.div>
      </section>
      <FeatureMarquee />
    </div>
  );
}

// The interactive walkthrough lives in its own file.
export { HowItWorks } from './HowItWorks';

// Features with live previews live in their own file.
export { Features } from './Features';

// The promise panel with live pictures lives in its own file.
export { Control } from './Control';

// The install section with platform steps lives in its own file.
export { InstallSection } from './Install';

// The FAQ accordion lives in its own file.
export { Faq } from './Faq';

// The closing sign-up band and the footer live in their own file.
export { FinalCta, LandingFooter } from './Closing';
