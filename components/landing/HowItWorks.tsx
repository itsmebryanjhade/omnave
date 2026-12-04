'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Flame, Layers, LoaderCircle, PenLine, Repeat } from 'lucide-react';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const STEP_MS = 5500;

const STEPS = [
  { title: 'Write or import', text: 'Take notes in a clean editor, or bring in a PDF, Word, PowerPoint, Markdown or text file. Documents are converted on your device and the original is kept.', Icon: PenLine, tint: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]', bar: 'bg-[var(--ux-notes-ink)]' },
  { title: 'Make cards and quizzes', text: 'Write Term :: Definition lines and turn them into flashcard drafts you review, or build your own sets and quizzes with multiple choice, true or false and short answers.', Icon: Layers, tint: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]', bar: 'bg-[var(--ux-cards-ink)]' },
  { title: 'Review and improve', text: 'Flip and rate cards, take quizzes with instant scoring, and watch your streak and progress grow from real study.', Icon: Repeat, tint: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]', bar: 'bg-[var(--ux-quiz-ink)]' },
] as const;

/** Entrance helper: nothing moves with reduced motion. */
function useEnter() {
  const reduce = useReducedMotion();
  return (delay: number, from: { x?: number; y?: number; scale?: number } = { y: 10 }) =>
    reduce ? {} : { initial: { opacity: 0, ...from }, animate: { opacity: 1, x: 0, y: 0, scale: 1 }, transition: { duration: 0.4, delay, ease: 'easeOut' as const } };
}

function ImportVisual() {
  const enter = useEnter();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 sm:flex-row sm:gap-6">
      <motion.div {...enter(0, { x: -20 })} className="w-40 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 shadow-sm">
        <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">PDF</span>
        <p className="m-0 mt-2 truncate text-sm font-semibold">lecture-3.pdf</p>
        <div className="mt-3 space-y-1.5" aria-hidden="true">{[90, 70, 80, 55].map((w) => <div key={w} className="h-1.5 rounded-full bg-[var(--ux-canvas)]" style={{ width: `${w}%` }} />)}</div>
      </motion.div>
      <motion.div {...enter(0.5, { scale: 0.6 })} className="flex flex-col items-center gap-1.5 text-xs font-semibold text-[var(--ux-import-ink)]">
        <span className="flex items-center gap-1.5 rounded-full bg-[var(--ux-import-bg)] px-3 py-1"><LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> On your device</span>
        <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0" aria-hidden="true" />
      </motion.div>
      <motion.div {...enter(1, { x: 20 })} className="w-56 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 shadow-[0_12px_30px_rgba(40,28,70,0.10)]">
        <div className="flex items-center justify-between"><span className="text-xs font-semibold text-[var(--ux-notes-ink)]">Editable note</span><span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"><Check className="h-3 w-3" aria-hidden="true" />Saved</span></div>
        <motion.p {...enter(1.3)} className="m-0 mt-2 text-base font-semibold">Cell biology</motion.p>
        <motion.p {...enter(1.55)} className="m-0 mt-1 text-xs text-[var(--ux-muted)]">## The nucleus</motion.p>
        <motion.p {...enter(1.8)} className="m-0 text-xs text-[var(--ux-muted)]">- Holds DNA and controls the cell</motion.p>
        <motion.p {...enter(2.05)} className="m-0 text-xs text-[var(--ux-muted)]">- Surrounded by a double membrane</motion.p>
      </motion.div>
    </div>
  );
}

const TERMS = [['Ionic', 'electrons transferred'], ['Covalent', 'electrons shared'], ['Metallic', 'sea of electrons']] as const;

function CardsVisual() {
  const enter = useEnter();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 sm:flex-row">
      <motion.div {...enter(0, { x: -16 })} className="w-60 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 shadow-sm">
        <p className="m-0 text-base font-semibold">Chemical bonds</p>
        <ul className="m-0 mt-2 space-y-1.5 p-0 text-xs">
          {TERMS.map(([term, definition], i) => (
            <motion.li key={term} {...enter(0.3 + i * 0.35)} className="flex list-none items-center gap-1 rounded-lg border border-[var(--ux-border)] px-2 py-1.5">
              <strong>{term}</strong><span className="font-mono text-[var(--ux-cards-ink)]">::</span><span className="truncate text-[var(--ux-muted)]">{definition}</span>
            </motion.li>
          ))}
        </ul>
      </motion.div>
      <div className="relative h-40 w-52" aria-hidden="true">
        {TERMS.map(([term, definition], i) => (
          <motion.div
            key={term}
            {...enter(1.4 + i * 0.4, { x: -60, scale: 0.7 })}
            className="absolute inset-x-0 top-4 rounded-2xl border border-white bg-[var(--ux-surface)] p-4 shadow-[0_10px_24px_rgba(40,28,70,0.12)]"
            style={{ rotate: `${(i - 1) * 5}deg`, translate: `${(i - 1) * 6}px ${i * 8}px`, zIndex: i }}
          >
            <span className="rounded-full bg-[var(--ux-cards-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-cards-ink)]">Card {i + 1}</span>
            <p className="m-0 mt-2 text-lg font-semibold">{term}</p>
            <p className="m-0 text-xs text-[var(--ux-muted)]">{definition}</p>
          </motion.div>
        ))}
        <motion.span {...enter(2.8, { scale: 0.6 })} className="absolute -bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--ux-cards-ink)] px-3 py-1 text-xs font-semibold text-white">3 drafts to review</motion.span>
      </div>
    </div>
  );
}

function ReviewVisual() {
  const reduce = useReducedMotion();
  const enter = useEnter();
  const [flipped, setFlipped] = useState(Boolean(reduce));
  useEffect(() => {
    if (reduce) return;
    const timer = window.setTimeout(() => setFlipped(true), 900);
    return () => window.clearTimeout(timer);
  }, [reduce]);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <div className="[perspective:900px]">
        <motion.div
          className="relative h-36 w-64 [transform-style:preserve-3d]"
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: reduce ? 0 : 0.6, ease: 'easeInOut' }}
        >
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 [backface-visibility:hidden]">
            <span className="rounded-full bg-[var(--ux-cards-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-cards-ink)]">Question</span>
            <p className="m-0 mt-2 text-xl font-semibold">Mitochondria</p>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-[var(--ux-cards-bg)] p-4 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[var(--ux-cards-ink)]">Answer</span>
            <p className="m-0 mt-2 text-sm">Makes most of the cell’s energy.</p>
          </div>
        </motion.div>
      </div>
      <motion.div {...enter(1.6)} className="grid w-64 grid-cols-4 gap-1.5 text-xs font-semibold">
        {[['Again', 'bg-rose-50 text-rose-800'], ['Hard', 'bg-amber-50 text-amber-800'], ['Good', 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-400'], ['Easy', 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]']].map(([label, look]) => (
          <span key={label} className={`rounded-full py-2 text-center ${look}`}>{label}</span>
        ))}
      </motion.div>
      <motion.div {...enter(2.2, { scale: 0.8 })} className="flex items-center gap-3">
        <span className="flex items-center gap-2 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-sm font-semibold"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Flame className="h-4 w-4" aria-hidden="true" /></span>Streak +1</span>
        <span className="flex items-end gap-1 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2" aria-hidden="true">
          {[10, 18, 12, 24, 30].map((h, i) => <span key={i} className={`w-2 rounded-sm ${i === 4 ? 'bg-[var(--ux-brand)]' : 'bg-[var(--ux-notes-bg)]'}`} style={{ height: h }} />)}
        </span>
      </motion.div>
    </div>
  );
}

const VISUALS = [ImportVisual, CardsVisual, ReviewVisual];

export function HowItWorks() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  // Walk through the steps until the visitor picks one (never with reduced motion).
  useEffect(() => {
    if (paused || reduce) return;
    const timer = window.setTimeout(() => setActive((step) => (step + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused, reduce]);

  const Visual = VISUALS[active];
  const step = STEPS[active];

  return (
    <section id="how-it-works" aria-labelledby="how-title" className="mx-auto w-full max-w-6xl xl:max-w-[min(72rem,76vw)] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">How it works</p>
        <h2 id="how-title" className="m-0 mt-2 text-balance text-3xl font-semibold tracking-tight text-[var(--ux-ink)] sm:text-4xl">From notes to knowledge in three steps</h2>
        <p className="m-0 mt-4 text-base leading-7 text-[var(--ux-muted)] sm:text-lg">No setup, no learning curve. Start with what you already have.</p>
      </div>

      <div className="mt-12 grid items-center gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        <ol className="m-0 space-y-3 p-0">
          {STEPS.map(({ title, text, Icon, tint, bar }, index) => (
            <li key={title} className="list-none">
              <button
                type="button"
                aria-current={active === index ? 'step' : undefined}
                onClick={() => { setActive(index); setPaused(true); }}
                className={`relative w-full overflow-hidden rounded-3xl border p-5 text-left transition-colors motion-reduce:transition-none ${FOCUS} ${active === index ? 'border-[var(--ux-border)] bg-[var(--ux-surface)] shadow-[0_12px_30px_rgba(40,28,70,0.08)]' : 'border-transparent hover:bg-[var(--ux-surface)]/60'}`}
              >
                <span className="flex items-center gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tint}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span>
                    <span className="block text-xs font-semibold text-[var(--ux-muted)]">Step {index + 1}</span>
                    <span className="block text-lg font-semibold text-[var(--ux-ink)]">{title}</span>
                  </span>
                </span>
                {/* Only the active step shows its explanation, so the list stays short. */}
                <span className={`grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${active === index ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <span className="overflow-hidden"><span className="block pt-3 leading-7 text-[var(--ux-muted)]">{text}</span></span>
                </span>
                {active === index && !paused && !reduce && (
                  <motion.span key={`bar-${active}`} aria-hidden="true" className={`absolute bottom-0 left-0 h-1 ${bar}`} initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: STEP_MS / 1000, ease: 'linear' }} />
                )}
              </button>
            </li>
          ))}
        </ol>

        <div className="relative h-[480px] overflow-hidden rounded-[32px] sm:h-[380px] border border-[var(--ux-border)] bg-[var(--ux-canvas)] p-6 text-[var(--ux-ink)]">
          <div aria-hidden="true" className="absolute inset-0 [background-image:radial-gradient(var(--ux-border)_1.2px,transparent_1.2px)] [background-size:20px_20px] opacity-70" />
          <div aria-hidden="true" className={`absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-70 blur-3xl ${step.tint.split(' ')[0]}`} />
          <span className="relative inline-flex items-center gap-1.5 rounded-full bg-[var(--ux-surface)] px-3 py-1 text-xs font-semibold text-[var(--ux-muted)]">
            Step {active + 1} · {step.title}
          </span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              className="relative h-[calc(100%-2rem)]"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Visual />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
