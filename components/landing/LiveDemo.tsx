'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bold, Check, FileText, Heading2, HelpCircle, Italic, Layers, List, RotateCcw, X } from 'lucide-react';
import { OmnaveMark } from '@/components/brand/OmnaveLogo';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';

// Sample study material, shown as sample. It mirrors what the app does: a note with Term :: Definition lines
// becomes flashcards, and a practice quiz checks the answer at once.
const CARDS = [
  { front: 'Mitochondria', back: 'Makes most of the cell’s energy (ATP).' },
  { front: 'Ribosome', back: 'Builds proteins from amino acids.' },
  { front: 'Nucleus', back: 'Holds the cell’s DNA and controls its activity.' },
];
const QUESTION = { prompt: 'Which part of the cell makes most of its energy?', options: ['Nucleus', 'Mitochondria', 'Ribosome', 'Cell wall'], answer: 'Mitochondria' };
const RATINGS = [
  { label: 'Again', className: 'bg-rose-50 text-rose-800' },
  { label: 'Hard', className: 'bg-amber-50 text-amber-800' },
  { label: 'Good', className: 'bg-emerald-50 text-emerald-800' },
  { label: 'Easy', className: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' },
];

type Tab = 'note' | 'cards' | 'quiz';
const TABS: { key: Tab; label: string; Icon: React.ComponentType<{ className?: string }>; tint: string }[] = [
  { key: 'note', label: 'Note', Icon: FileText, tint: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' },
  { key: 'cards', label: 'Flashcards', Icon: Layers, tint: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]' },
  { key: 'quiz', label: 'Quiz', Icon: HelpCircle, tint: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]' },
];

function NoteView({ onReview }: { onReview: () => void }) {
  const reduce = useReducedMotion();
  // Lines appear one by one, then each Term :: Definition line is tagged as a card, then the stack is offered.
  const appear = (step: number) => (reduce ? {} : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, delay: 0.15 + step * 0.35 } });
  const pop = (step: number) => (reduce ? {} : { initial: { opacity: 0, scale: 0.6 }, animate: { opacity: 1, scale: 1 }, transition: { type: 'spring' as const, stiffness: 420, damping: 22, delay: 1.5 + step * 0.25 } });
  return (
    <div className="flex h-full flex-col text-sm text-[var(--ux-ink)]">
      <div className="flex items-center gap-1 text-[var(--ux-muted)]" aria-hidden="true">
        {[Heading2, Bold, Italic, List].map((Icon, i) => (
          <span key={i} className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ux-canvas)]"><Icon className="h-3.5 w-3.5" /></span>
        ))}
        <span className="ml-auto flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"><Check className="h-3 w-3" /> Saved</span>
      </div>
      <motion.h3 {...appear(0)} className="m-0 mt-3 text-xl font-semibold tracking-tight">Cell structure</motion.h3>
      <motion.p {...appear(1)} className="m-0 mt-1 leading-6 text-[var(--ux-muted)]">Every living thing is made of <strong className="font-semibold text-[var(--ux-ink)]">cells</strong>. Key parts:</motion.p>
      <ul className="m-0 mb-4 mt-2.5 space-y-2 p-0">
        {CARDS.map((card, i) => (
          <motion.li key={card.front} {...appear(2 + i)} className="flex list-none items-center gap-2 rounded-xl border border-[var(--ux-border)] px-2.5 py-1.5">
            <span className="min-w-0 flex-1 truncate">
              <strong className="font-semibold">{card.front}</strong>
              <span className="mx-1.5 font-mono text-[var(--ux-cards-ink)]">::</span>
              <span className="text-[var(--ux-muted)]">{card.back}</span>
            </span>
            <motion.span {...pop(i)} className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--ux-cards-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ux-cards-ink)]">
              <Layers className="h-3 w-3" aria-hidden="true" /> card
            </motion.span>
          </motion.li>
        ))}
      </ul>
      <motion.div {...(reduce ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, delay: 2.4 } })} className="mt-auto flex items-center gap-3 rounded-2xl bg-[var(--ux-cards-bg)] py-2.5 pl-2.5 pr-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ux-surface)] text-[var(--ux-cards-ink)]" aria-hidden="true"><Layers className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1 text-xs leading-4 text-[var(--ux-cards-ink)]"><strong className="block whitespace-nowrap text-sm">3 flashcards ready</strong><span className="hidden sm:inline">from your Term :: Definition lines</span></span>
        <button type="button" onClick={onReview} className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full bg-[var(--ux-surface)] px-3 text-xs font-semibold text-[var(--ux-cards-ink)] hover:bg-white ${FOCUS}`}>
          {/* Phones get the short label so the bar stays one line inside the panel. */}
          <span className="sm:hidden" aria-hidden="true">Review</span><span className="sr-only sm:not-sr-only">Review these 3 cards</span> <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </motion.div>
    </div>
  );
}

function CardsView({ onInteract }: { onInteract: () => void }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rated, setRated] = useState<string[]>([]);
  const done = rated.length === CARDS.length;
  const card = CARDS[index];

  if (done) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Check className="h-6 w-6" aria-hidden="true" /></span>
        <p className="m-0 font-semibold text-[var(--ux-ink)]">Review complete</p>
        <p className="m-0 text-sm text-[var(--ux-muted)]">{RATINGS.map((r) => `${rated.filter((x) => x === r.label).length} ${r.label}`).join(' · ')}</p>
        <button type="button" onClick={() => { setRated([]); setIndex(0); setFlipped(false); }} className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-sm font-semibold text-[var(--ux-ink)] ${FOCUS}`}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Review again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ux-border)]" aria-hidden="true">
          <div className="h-full rounded-full bg-[var(--ux-cards-ink)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(rated.length / CARDS.length) * 100}%` }} />
        </div>
        <span className="text-xs font-medium text-[var(--ux-muted)]">{rated.length} of {CARDS.length} rated</span>
      </div>
      <button
        type="button"
        onClick={() => { setFlipped((value) => !value); onInteract(); }}
        aria-label={flipped ? 'Show question' : 'Reveal answer'}
        className={`flex min-h-[150px] flex-1 flex-col items-center justify-center gap-2 rounded-2xl p-5 text-center transition-colors duration-200 motion-reduce:transition-none ${FOCUS} ${flipped ? 'bg-[var(--ux-cards-bg)]' : 'border border-[var(--ux-border)] bg-[var(--ux-surface)]'}`}
      >
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--ux-cards-ink)]">{flipped ? 'Answer' : `Card ${index + 1} of ${CARDS.length}`}</span>
        <span className={`text-[var(--ux-ink)] ${flipped ? 'text-base' : 'text-xl font-semibold'}`}>{flipped ? card.back : card.front}</span>
        {!flipped && <span className="text-xs text-[var(--ux-muted)]">Tap to reveal the answer</span>}
      </button>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden={!flipped}>
        {RATINGS.map((rating) => (
          <button
            key={rating.label}
            type="button"
            disabled={!flipped}
            onClick={() => { setRated((list) => [...list, rating.label]); setIndex((i) => Math.min(i + 1, CARDS.length - 1)); setFlipped(false); onInteract(); }}
            className={`min-h-[40px] rounded-full text-xs font-semibold transition-opacity disabled:opacity-35 ${FOCUS} ${rating.className}`}
          >
            {rating.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function QuizView({ onInteract }: { onInteract: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const correct = picked === QUESTION.answer;
  return (
    <div className="flex h-full flex-col gap-3">
      <span className="w-fit rounded-full bg-[var(--ux-quiz-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ux-quiz-ink)]">Multiple choice</span>
      <p className="m-0 font-semibold text-[var(--ux-ink)]">{QUESTION.prompt}</p>
      <div className="space-y-1.5">
        {QUESTION.options.map((option, i) => {
          const isAnswer = option === QUESTION.answer;
          const look = !picked ? 'border-[var(--ux-border)] hover:bg-[var(--ux-canvas)]'
            : isAnswer ? 'border-emerald-300 bg-emerald-50' : option === picked ? 'border-amber-300 bg-amber-50' : 'border-[var(--ux-border)] opacity-60';
          return (
            <button key={option} type="button" disabled={Boolean(picked)} onClick={() => { setPicked(option); onInteract(); }} className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl border px-3 text-left text-sm text-[var(--ux-ink)] ${FOCUS} ${look}`}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ux-canvas)] text-xs font-semibold text-[var(--ux-muted)]">{'ABCD'[i]}</span>
              <span className="flex-1">{option}</span>
              {picked && isAnswer && <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />}
              {picked === option && !isAnswer && <X className="h-4 w-4 text-amber-700" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="min-h-[24px] text-sm">
        {picked && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--ux-ink)]">{correct ? 'Correct!' : `Not quite: it’s ${QUESTION.answer}.`}</span>
            <button type="button" onClick={() => setPicked(null)} className={`rounded-full px-2 text-[var(--ux-brand)] underline-offset-2 hover:underline ${FOCUS}`}>Try again</button>
          </span>
        )}
      </div>
    </div>
  );
}

/** A small, working Omnave window with sample content: visitors can flip cards and answer a quiz question. */
export function LiveDemo() {
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<Tab>('note');
  const [touched, setTouched] = useState(false);

  // Walk through the tabs on its own until the visitor takes over (never with reduced motion).
  useEffect(() => {
    if (touched || reduceMotion) return;
    const timer = window.setInterval(() => setTab((current) => TABS[(TABS.findIndex((t) => t.key === current) + 1) % TABS.length].key), 6000);
    return () => window.clearInterval(timer);
  }, [touched, reduceMotion]);

  const interact = () => setTouched(true);

  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[48px] bg-[radial-gradient(60%_60%_at_70%_30%,var(--ux-notes-bg),transparent),radial-gradient(50%_50%_at_20%_80%,var(--ux-cards-bg),transparent)] opacity-80 blur-2xl" />
      <section aria-label="Try Omnave: sample workspace" className="overflow-hidden rounded-[28px] border border-[var(--ux-border)] bg-[var(--ux-surface)] shadow-[0_24px_60px_rgba(40,28,70,0.14)]">
        <header className="flex items-center gap-3 border-b border-[var(--ux-border)] px-4 py-3">
          <OmnaveMark size={22} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ux-ink)]">Biology · Cell structure</span>
          <span className="rounded-full bg-[var(--ux-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--ux-muted)]">Sample</span>
        </header>
        <div className="bg-[var(--ux-canvas)] p-3 sm:p-4">
          <div role="tablist" aria-label="Sample tools" className="mb-3 flex w-fit gap-1 rounded-full bg-[var(--ux-surface)] p-1">
            {TABS.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`demo-tab-${key}`}
                aria-selected={tab === key}
                aria-controls="demo-panel"
                onClick={() => { setTab(key); interact(); }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors motion-reduce:transition-none ${FOCUS} ${tab === key ? 'bg-[var(--ux-brand)] text-white' : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`} className="h-[356px] rounded-2xl bg-[var(--ux-surface)] p-4 sm:p-5" onPointerDown={interact}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                className="h-full"
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                {tab === 'note' ? <NoteView onReview={() => { setTab('cards'); interact(); }} /> : tab === 'cards' ? <CardsView onInteract={interact} /> : <QuizView onInteract={interact} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>
    </div>
  );
}
