'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, LifeBuoy, Plus } from 'lucide-react';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';

// Answers only claim what the app does today (see docs/product/PRODUCT_RULES.md).
const FAQS = [
  { q: 'Is Omnave free?', a: 'Yes. Writing notes and creating, reviewing and taking flashcards and quizzes is free. Some optional cloud features, such as cloud AI, use credits.' },
  { q: 'Do I need an account?', a: 'Yes, a free one. It takes under a minute, and it lets you sign in on your phone and laptop and send materials between them. Your work is still saved on your device first.' },
  { q: 'Where is my work saved?', a: 'On your device first: a save means your device has stored it. You can export a backup file at any time, and signing out never deletes your local Library.' },
  { q: 'Is my data private?', a: 'Your Library lives on your device. Materials only leave it when you choose to, for example when you send them to another device through your account or export a backup.' },
  { q: 'Does Omnave make flashcards for me?', a: 'Only when you ask. Write your own cards, or write Term :: Definition lines in a note and turn them into drafts you review before saving. Nothing is generated automatically.' },
  { q: 'Which files can I import?', a: 'PDF, Word (.docx), PowerPoint (.pptx), Markdown and plain text. Omnave keeps the original and gives you an editable copy to study from.' },
] as const;

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();

  return (
    <section id="faq" aria-labelledby="faq-title" className="mx-auto w-full max-w-6xl xl:max-w-[min(72rem,76vw)] scroll-mt-24 px-5 pb-20 sm:px-8 sm:pb-24">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">FAQ</p>
          <h2 id="faq-title" className="m-0 mt-2 text-balance text-3xl font-semibold tracking-tight text-[var(--ux-ink)] sm:text-4xl">Questions, answered</h2>
          <p className="m-0 mt-4 max-w-sm leading-7 text-[var(--ux-muted)]">The short version: it is free to start, your work stays on your device, and nothing happens without you.</p>
          <div className="mt-8 hidden rounded-3xl bg-[var(--ux-notes-bg)] p-6 lg:block">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--ux-surface)] text-[var(--ux-notes-ink)]"><LifeBuoy className="h-5 w-5" aria-hidden="true" /></span>
            <p className="m-0 mt-4 font-semibold text-[var(--ux-ink)]">Still have questions?</p>
            <p className="m-0 mt-1 text-sm leading-6 text-[var(--ux-muted)]">Guides and answers for getting set up, importing and moving your work.</p>
            <Link href="/support" className={`mt-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-[var(--ux-notes-ink)] hover:underline ${FOCUS}`}>Visit help and support <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </div>

        <div>
          <ul className="m-0 space-y-3 p-0">
            {FAQS.map(({ q, a }, index) => {
              const isOpen = open === index;
              const panel = `${id}-faq-${index}`;
              return (
                <li key={q} className={`list-none rounded-3xl border transition-colors duration-200 motion-reduce:transition-none ${isOpen ? 'border-[var(--ux-border)] bg-[var(--ux-surface)] shadow-[0_12px_30px_rgba(40,28,70,0.07)]' : 'border-[var(--ux-border)] bg-[var(--ux-surface)]/60'}`}>
                  <h3 className="m-0">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panel}
                      id={`${panel}-button`}
                      onClick={() => setOpen(isOpen ? null : index)}
                      className={`flex min-h-[64px] w-full items-center justify-between gap-4 rounded-3xl px-6 text-left text-base font-semibold text-[var(--ux-ink)] ${FOCUS}`}
                    >
                      {q}
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-300 motion-reduce:transition-none ${isOpen ? 'rotate-45 bg-[var(--ux-brand)] text-white' : 'bg-[var(--ux-canvas)] text-[var(--ux-muted)]'}`}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  </h3>
                  {/* Height animates through grid rows, so long answers open smoothly without measuring. */}
                  <div
                    id={panel}
                    role="region"
                    aria-labelledby={`${panel}-button`}
                    className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                  >
                    <div className="overflow-hidden" inert={!isOpen}>
                      <p className="m-0 px-6 pb-6 pr-16 leading-7 text-[var(--ux-muted)]">{a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/support" className={`mt-6 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-[var(--ux-brand)] hover:underline lg:hidden ${FOCUS}`}>
            <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Still have questions? Visit help and support
          </Link>
        </div>
      </div>
    </section>
  );
}
