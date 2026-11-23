'use client';

import React from 'react';
import { Layers, HelpCircle, AlignLeft, Download } from 'lucide-react';
import type { WorkspaceTab } from '../types';
import { PILL_SECONDARY } from '@/components/ds/buttons';

interface NoteStudyToolsProps {
  onGenerate?: (kind:'quiz'|'summary') => void;
  /** Opens the full-width flashcard maker in the Flashcards tab (local notes only). */
  onMakeFlashcards?: () => void;
  /** The note backup panel (local notes only). */
  backup?: React.ReactNode;
  hasSummary?: boolean;
  hasQuiz?: boolean;
  onOpenTab: (tab: WorkspaceTab) => void;
}

const CARD = 'rounded-3xl p-5';
// Every tool button is the same white pill on its tint, full width, so the cards read as one set.
const OPEN = `${PILL_SECONDARY} w-full whitespace-normal border-transparent text-center`;

function Heading({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white">{icon}</span>
      <span className="min-w-0">
        <span className="block text-base font-semibold">{title}</span>
        {hint && <span className="block text-xs opacity-90">{hint}</span>}
      </span>
    </div>
  );
}

/** The right-hand column of a note: only the tools this storage mode really has, each opening the real tool. */
export function NoteStudyTools({ onMakeFlashcards, backup, hasSummary, hasQuiz, onOpenTab, onGenerate }: NoteStudyToolsProps) {
  if (!onMakeFlashcards && !backup && !hasSummary && !hasQuiz) return null;
  return (
    <aside aria-label="Study tools" className="flex flex-col gap-3 text-[var(--ux-ink)] lg:col-start-2">
      <h2 className="m-0 px-1 text-lg font-semibold">Study tools</h2>

      {onMakeFlashcards && (
        <section className={`${CARD} flex flex-col gap-3 bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]`}>
          <Heading icon={<Layers className="h-5 w-5" aria-hidden="true" />} title="Flashcards" hint="From your note for free, or with AI" />
          {/* Opens in the Flashcards tab; nothing expands inside this column. */}
          <button type="button" onClick={onMakeFlashcards} className={OPEN}>Make flashcards</button>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        {hasQuiz && (
          <section className={`${CARD} flex flex-col justify-between gap-3 bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]`}>
            <Heading icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />} title="Practice quiz" />
            <button type="button" onClick={() => onOpenTab('quiz')} className={OPEN}>Open quiz</button>
            {onGenerate&&<button type="button" onClick={()=>onGenerate('quiz')} className={OPEN}>Generate quiz with AI</button>}
          </section>
        )}
        {hasSummary && (
          <section className={`${CARD} flex flex-col justify-between gap-3 bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]`}>
            <Heading icon={<AlignLeft className="h-5 w-5" aria-hidden="true" />} title="Summary" />
            <button type="button" onClick={() => onOpenTab('summary')} className={OPEN}>Open summary</button>
            {onGenerate&&<button type="button" onClick={()=>onGenerate('summary')} className={OPEN}>Generate summary with AI</button>}
          </section>
        )}
      </div>

      {backup && (
        <section className={`${CARD} space-y-3 bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]`}>
          <Heading icon={<Download className="h-5 w-5" aria-hidden="true" />} title="Back up or move" hint="Export a file or restore one" />
          {backup}
        </section>
      )}
    </aside>
  );
}
