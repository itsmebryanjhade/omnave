'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlignLeft, ArrowDown, BarChart3, Bold, Check, FileText, Flame, Heading2, HelpCircle, Laptop, Layers, List, Send, Smartphone, Upload } from 'lucide-react';

const TINT = {
  notes: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]',
  cards: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',
  quiz: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]',
  summary: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]',
  import: 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]',
} as const;
type Tone = keyof typeof TINT;

// ── Live previews (sample content). Each shows the feature working; nothing moves with reduced motion. ──

const TYPED = 'Photosynthesis turns light into chemical energy.';

function NotesPreview() {
  const reduce = useReducedMotion();
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (reduce) return;
    // Types the line, waits, then starts again: a note being written.
    const timer = window.setInterval(() => setTyped((n) => (n >= TYPED.length + 18 ? 0 : n + 1)), 70);
    return () => window.clearInterval(timer);
  }, [reduce]);
  // Same first render on server and client; with reduced motion the full line simply shows.
  const text = reduce ? TYPED : TYPED.slice(0, Math.min(typed, TYPED.length));
  const words = text.trim() ? text.trim().split(/\s+/).length + 6 : 6;
  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-sm shadow-sm">
      <div className="flex items-center gap-1 text-[var(--ux-muted)]" aria-hidden="true">
        {[Heading2, Bold, List].map((Icon, i) => <span key={i} className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ux-canvas)]"><Icon className="h-3 w-3" /></span>)}
        <span className="ml-auto flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"><Check className="h-3 w-3" />Saved</span>
      </div>
      <p className="m-0 mt-3 font-semibold">Plants and energy</p>
      <p className="m-0 mt-1 text-[var(--ux-muted)]">Chloroplasts hold the green pigment chlorophyll.</p>
      <p className="m-0 min-h-[20px] text-[var(--ux-ink)]">{text}<span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-[var(--ux-brand)] motion-reduce:animate-none" aria-hidden="true" /></p>
      <p className="m-0 mt-3 border-t border-[var(--ux-border)] pt-2 text-[11px] text-[var(--ux-muted)]">{words} words · 1 min read · 1 heading</p>
    </div>
  );
}

function FlipPreview() {
  // Hover or keyboard focus flips the card; a tap toggles it on touch screens.
  const [flipped, setFlipped] = useState(false);
  return (
    <button type="button" onClick={() => setFlipped((v) => !v)} aria-label={flipped ? 'Show question' : 'Reveal answer'} className="group [perspective:800px] focus-visible:outline-none">
      <span className={`relative block h-32 w-52 transition-transform duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)] group-focus-visible:[transform:rotateY(180deg)] motion-reduce:transition-none ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
        <span className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] shadow-sm [backface-visibility:hidden]">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${TINT.cards}`}>Question</span>
          <span className="mt-2 text-lg font-semibold text-[var(--ux-ink)]">Osmosis</span>
          <span className="mt-1 text-[11px] text-[var(--ux-muted)]">Hover to flip</span>
        </span>
        <span className={`absolute inset-0 flex flex-col items-center justify-center rounded-2xl p-3 text-center [backface-visibility:hidden] [transform:rotateY(180deg)] ${TINT.cards}`}>
          <span className="text-sm text-[var(--ux-ink)]">Water moving across a membrane toward more solute.</span>
          <span className="mt-2 flex gap-1 text-[10px] font-semibold"><span className="rounded-full bg-white px-1.5 py-0.5">Again</span><span className="rounded-full bg-white px-1.5 py-0.5">Good</span><span className="rounded-full bg-white px-1.5 py-0.5">Easy</span></span>
        </span>
      </span>
    </button>
  );
}

function QuizPreview() {
  return (
    <div className="w-full max-w-[15rem] space-y-1.5 text-xs">
      <p className="m-0 mb-2 text-sm font-semibold text-[var(--ux-ink)]">Powerhouse of the cell?</p>
      {['Nucleus', 'Mitochondria', 'Ribosome'].map((option, i) => (
        <motion.span
          key={option}
          initial={false}
          whileInView={option === 'Mitochondria' ? { scale: [1, 1.04, 1] } : {}}
          viewport={{ once: true }}
          transition={{ delay: 0.6, duration: 0.4 }}
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${option === 'Mitochondria' ? 'border-emerald-300 bg-emerald-50 font-semibold text-[var(--ux-ink)]' : 'border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-muted)]'}`}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ux-canvas)] text-[10px] font-semibold">{'ABC'[i]}</span>
          <span className="flex-1">{option}</span>
          {option === 'Mitochondria' && <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />}
        </motion.span>
      ))}
    </div>
  );
}

function SummaryPreview() {
  return (
    <div className="w-full max-w-[15rem] rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-3 text-xs shadow-sm">
      <p className="m-0 text-sm font-semibold text-[var(--ux-ink)]">Summary</p>
      <p className="m-0 mt-1 leading-5 text-[var(--ux-muted)]">- Cells are the unit of life<br />- DNA lives in the nucleus</p>
      <motion.p initial={false} whileInView={{ opacity: [0, 1], y: [6, 0] }} viewport={{ once: true }} transition={{ delay: 0.5 }} className="m-0 mt-2 rounded-xl bg-amber-50 px-2 py-1.5 text-amber-900">
        <strong>Out of date:</strong> the note changed
      </motion.p>
    </div>
  );
}

function MovePreview() {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full max-w-[15rem] items-center gap-2 text-[var(--ux-muted)]" aria-hidden="true">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ux-surface)] shadow-sm"><Laptop className="h-6 w-6" /></span>
      <span className="relative h-0.5 flex-1 border-t-2 border-dashed border-[var(--ux-border)]">
        {!reduce && (
          <motion.span className="absolute -top-[7px] left-0 flex h-3 w-3 rounded-full bg-[var(--ux-import-ink)]" animate={{ left: ['0%', '92%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.4 }} />
        )}
      </span>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ux-surface)] shadow-sm"><Smartphone className="h-6 w-6" /></span>
    </div>
  );
}

const BARS = [3, 1, 4, 2, 6, 4, 8];

function ProgressPreview() {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full max-w-md items-end gap-4">
      <div className="flex h-28 flex-1 items-end gap-2 rounded-2xl bg-[var(--ux-surface)] p-3 shadow-sm" aria-hidden="true">
        {BARS.map((value, i) => (
          <motion.span
            key={i}
            className={`flex-1 origin-bottom rounded-md ${i === BARS.length - 1 ? 'bg-[var(--ux-brand)]' : 'bg-[var(--ux-notes-bg)]'}`}
            style={{ height: `${(value / 8) * 100}%` }}
            initial={reduce ? false : { scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08, duration: 0.5, ease: 'easeOut' }}
          />
        ))}
      </div>
      <div className="space-y-2">
        <span className="flex items-center gap-2 rounded-2xl bg-[var(--ux-surface)] px-3 py-2 text-sm font-semibold shadow-sm"><span className={`flex h-7 w-7 items-center justify-center rounded-lg ${TINT.cards}`}><Flame className="h-4 w-4" aria-hidden="true" /></span>3-day streak</span>
        <span className="flex items-center gap-2 rounded-2xl bg-[var(--ux-surface)] px-3 py-2 text-sm font-semibold shadow-sm"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Check className="h-4 w-4" aria-hidden="true" /></span>Quiz 80%</span>
      </div>
    </div>
  );
}

const FILES = [['PDF', 'bg-red-50 text-red-700'], ['DOCX', 'bg-blue-50 text-blue-700'], ['PPTX', 'bg-orange-50 text-orange-700'], ['MD', 'bg-[var(--ux-canvas)] text-[var(--ux-ink)]'], ['TXT', 'bg-[var(--ux-canvas)] text-[var(--ux-muted)]']] as const;

function ImportPreview() {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-1.5">
        {FILES.map(([label, look], i) => (
          <motion.span key={label} initial={reduce ? false : { opacity: 0, y: -8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className={`rounded-lg px-2 py-1 text-[10px] font-bold shadow-sm ${look}`}>{label}</motion.span>
        ))}
      </div>
      <ArrowDown className="h-4 w-4 text-[var(--ux-import-ink)]" aria-hidden="true" />
      <span className="flex items-center gap-2 rounded-2xl bg-[var(--ux-surface)] px-3 py-2 text-xs font-semibold shadow-sm"><FileText className="h-4 w-4 text-[var(--ux-notes-ink)]" aria-hidden="true" />Editable note · original kept</span>
    </div>
  );
}

const FEATURES: { Icon: React.ComponentType<{ className?: string }>; tone: Tone; title: string; text: string; Preview: () => React.ReactElement; wide?: boolean }[] = [
  { Icon: FileText, tone: 'notes', title: 'Notes that keep up', text: 'A focused Markdown editor that saves as you type, with word count and reading time. Headings, lists and bold in one tap.', Preview: NotesPreview, wide: true },
  { Icon: Layers, tone: 'cards', title: 'Flashcards you actually review', text: 'Flip, rate and repeat. Every rating is saved, so you can see which cards still need work.', Preview: FlipPreview },
  { Icon: HelpCircle, tone: 'quiz', title: 'Practice quizzes', text: 'Multiple choice and true or false are scored at once. Short answers are graded by you, honestly.', Preview: QuizPreview },
  { Icon: AlignLeft, tone: 'summary', title: 'Summaries in your words', text: 'Write a summary next to each note. If the note changes later, Omnave tells you it may be out of date.', Preview: SummaryPreview },
  { Icon: Send, tone: 'import', title: 'Move between devices', text: 'Export a study package as a backup, or send selected notes, cards and quizzes from your laptop to your phone.', Preview: MovePreview },
  { Icon: BarChart3, tone: 'notes', title: 'Progress you can see', text: 'Study streaks, a 7 and 30 day activity chart, how you rated your cards and your quiz scores, from real study only.', Preview: ProgressPreview, wide: true },
  { Icon: Upload, tone: 'import', title: 'Bring your documents', text: 'Import PDF, Word, PowerPoint, Markdown and text files and get an editable copy. The original is kept unchanged.', Preview: ImportPreview },
];

export function Features() {
  const reduce = useReducedMotion();
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-24 bg-[var(--ux-surface)] py-20 sm:py-24">
      <div className="mx-auto w-full max-w-6xl xl:max-w-[min(72rem,76vw)] px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">Features</p>
          <h2 id="features-title" className="m-0 mt-2 text-balance text-3xl font-semibold tracking-tight text-[var(--ux-ink)] sm:text-4xl">Everything you need to study, in one calm place</h2>
          <p className="m-0 mt-4 text-base leading-7 text-[var(--ux-muted)] sm:text-lg">Notes, flashcards, quizzes and summaries live together, so revising is one tap away from what you wrote.</p>
        </div>
        <ul className="m-0 mt-12 grid gap-4 p-0 md:grid-cols-3">
          {FEATURES.map(({ Icon, tone, title, text, Preview, wide }, index) => (
            <motion.li
              key={title}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.4, delay: (index % 3) * 0.08 }}
              className={`group flex list-none flex-col overflow-hidden rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-canvas)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(40,28,70,0.10)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${wide ? 'md:col-span-2' : ''}`}
            >
              <div className="relative flex h-56 items-center justify-center overflow-hidden px-5 text-[var(--ux-ink)]">
                <div aria-hidden="true" className="absolute inset-0 [background-image:radial-gradient(var(--ux-border)_1.1px,transparent_1.1px)] [background-size:18px_18px] opacity-60" />
                <div aria-hidden="true" className={`absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-70 blur-2xl ${TINT[tone].split(' ')[0]}`} />
                <div className="relative flex w-full justify-center"><Preview /></div>
              </div>
              <div className="flex-1 border-t border-[var(--ux-border)] bg-[var(--ux-surface)] p-6">
                <span className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${TINT[tone]}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <h3 className="m-0 text-lg font-semibold text-[var(--ux-ink)]">{title}</h3>
                </span>
                <p className="m-0 mt-3 max-w-xl leading-7 text-[var(--ux-muted)]">{text}</p>
              </div>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
