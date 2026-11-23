'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Check, Flame, HelpCircle, Layers } from 'lucide-react';
import { OmnaveLogo } from '@/components/brand/OmnaveLogo';
import { AuthForm } from './AuthForm';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';

const COPY = {
  login: { title: 'Good to see you again.', text: 'Your notes, cards and quizzes are right where you left them.' },
  signup: { title: 'Turn your notes into cards and quizzes that stick.', text: 'Free to start. Saved on your device. Nothing is generated unless you ask.' },
} as const;

/** Brand side (desktop): a short message and a few study moments floating over the canvas. Decorative sample UI. */
function BrandPanel({ mode }: { mode: 'login' | 'signup' }) {
  const reduce = useReducedMotion();
  const pop = (delay: number) => (reduce ? {} : { initial: { opacity: 0, y: 16, scale: 0.95 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { delay, duration: 0.5 } });
  return (
    <div className="relative isolate hidden overflow-hidden rounded-[36px] bg-[var(--ux-canvas)] p-12 lg:flex lg:flex-col xl:p-16">
      <div aria-hidden="true" className="absolute inset-0 -z-10 [background-image:radial-gradient(var(--ux-border)_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_40%,#000,transparent)]" />
      <div aria-hidden="true" className="landing-float absolute -left-16 top-10 -z-10 h-96 w-96 rounded-full bg-[var(--ux-notes-bg)] blur-3xl" />
      <div aria-hidden="true" className="landing-float absolute -right-10 bottom-10 -z-10 h-[28rem] w-[28rem] rounded-full bg-[var(--ux-cards-bg)] blur-3xl [animation-delay:-4s]" />
      <div aria-hidden="true" className="landing-float absolute bottom-1/3 left-1/3 -z-10 h-64 w-64 rounded-full bg-[var(--ux-quiz-bg)] opacity-60 blur-3xl [animation-delay:-7s]" />

      <Link href="/" aria-label="Omnave home" className={`w-fit rounded-xl ${FOCUS}`}><OmnaveLogo size={34} /></Link>
      <div className="my-auto py-10">
      <h2 className="m-0 max-w-lg text-balance text-4xl font-semibold leading-[1.15] tracking-tight text-[var(--ux-ink)] xl:text-5xl">{COPY[mode].title}</h2>
      <p className="m-0 mt-4 max-w-md text-lg leading-8 text-[var(--ux-muted)]">{COPY[mode].text}</p>

      <div aria-hidden="true" className="relative mt-12 h-56 max-w-xl origin-top-left xl:scale-110 2xl:scale-125">
        <motion.div {...pop(0.2)} className="absolute left-0 top-0 w-64 -rotate-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5 shadow-[0_18px_40px_rgba(40,28,70,0.10)]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ux-cards-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ux-cards-ink)]"><Layers className="h-3.5 w-3.5" />Flashcard</span>
          <p className="m-0 mt-3 text-xl font-semibold text-[var(--ux-ink)]">Mitochondria</p>
          <p className="m-0 mt-1 text-sm text-[var(--ux-muted)]">Makes most of the cell’s energy.</p>
        </motion.div>
        <motion.div {...pop(0.45)} className="absolute right-0 top-10 w-56 rotate-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 shadow-[0_18px_40px_rgba(40,28,70,0.10)]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ux-quiz-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ux-quiz-ink)]"><HelpCircle className="h-3.5 w-3.5" />Quiz</span>
          <p className="m-0 mt-2 flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-[var(--ux-ink)]">B. Mitochondria <Check className="h-4 w-4 text-emerald-700" /></p>
        </motion.div>
        <motion.div {...pop(0.7)} className="absolute bottom-0 left-16 flex items-center gap-2 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-sm font-semibold text-[var(--ux-ink)] shadow-[0_12px_30px_rgba(40,28,70,0.10)]">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Flame className="h-4 w-4" /></span>3-day streak
        </motion.div>
      </div>
      </div>
      <p className="m-0 text-sm text-[var(--ux-muted)]">Notes · Flashcards · Practice quizzes · Summaries</p>
    </div>
  );
}

/** Full-page sign-in or sign-up: brand panel on the left from 1024 px, the form on the right. */
export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  return (
    <div className="min-h-screen bg-[var(--ux-surface)] p-3 text-[var(--ux-ink)] sm:p-4">
      <div className="grid min-h-[calc(100vh-1.5rem)] gap-4 sm:min-h-[calc(100vh-2rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <BrandPanel mode={mode} />
        <main className="flex flex-col px-3 py-4 sm:px-8 xl:px-16">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-medium text-[var(--ux-muted)] hover:text-[var(--ux-ink)] ${FOCUS}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
            </Link>
            <Link href="/" aria-label="Omnave home" className={`rounded-xl lg:hidden ${FOCUS}`}><OmnaveLogo size={28} /></Link>
          </div>
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10 xl:max-w-lg">
            <AuthForm mode={mode} />
          </div>
          <p className="m-0 text-center text-xs text-[var(--ux-muted)]">
            By continuing you agree to the <Link href="/terms" className={`rounded underline ${FOCUS}`}>Terms</Link> and <Link href="/privacy" className={`rounded underline ${FOCUS}`}>Privacy policy</Link>.
          </p>
        </main>
      </div>
    </div>
  );
}
