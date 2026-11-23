'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookOpen, Check, FileText, Flame, LoaderCircle, Plus, Target, X } from 'lucide-react';
import { OmnaveLogo } from '@/components/brand/OmnaveLogo';
import {
  GOAL_OPTIONS, LEVELS, MAX_SUBJECTS, firstName, normalizeProfile, saveLocalStudyProfile, suggestedSubjects, toAccountMetadata,
  type StudyLevel, type StudyProfile,
} from '@/lib/studyProfile';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const FIELD = 'min-h-[52px] w-full rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-base text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] focus:border-[var(--ux-brand)] focus:outline-none focus:ring-4 focus:ring-[var(--ux-notes-bg)]';
const PRIMARY = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--ux-brand)] px-6 font-semibold text-white hover:bg-[var(--ux-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const GHOST = `inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 font-semibold text-[var(--ux-muted)] hover:bg-[var(--ux-surface)] hover:text-[var(--ux-ink)] ${FOCUS}`;
const QUESTIONS = 4;

/** A choice button that reads as a selectable card or chip. */
function Choice({ selected, onClick, children, className = '' }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-2xl border text-left transition-colors motion-reduce:transition-none ${FOCUS} ${selected ? 'border-[var(--ux-brand)] bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' : 'border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)] hover:border-[var(--ux-brand)]/50'} ${className}`}
    >
      {children}
    </button>
  );
}

/** Onboarding after sign-up: four short questions that set up Home, saved to the account and to this device. */
export function SetupFlow({ initial }: { initial: StudyProfile }) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const id = useId();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial.name);
  const [level, setLevel] = useState<StudyLevel | null>(initial.level);
  const [course, setCourse] = useState(initial.course);
  const [subjects, setSubjects] = useState<string[]>(initial.subjects);
  const [draft, setDraft] = useState('');
  const [dailyGoal, setDailyGoal] = useState<number | null>(initial.dailyGoal);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<StudyProfile | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each step moves focus to its question so keyboard and screen-reader users land in the right place.
  useEffect(() => { heading.current?.focus(); }, [step]);

  const addSubject = (value: string) => {
    const next = normalizeProfile({ subjects: [...subjects, value] }).subjects;
    setSubjects(next);
    setDraft('');
  };

  const canContinue = step === 0 ? name.trim().length > 0 : step === 1 ? level !== null : true;

  const save = async () => {
    setSaving(true);
    setError(null);
    const profile = normalizeProfile({ name, level, course, subjects, dailyGoal });
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      const { error: updateError } = await supabase.auth.updateUser({ data: toAccountMetadata(profile) });
      if (updateError) throw updateError;
      saveLocalStudyProfile(profile);
      setSaved(profile);
      setStep(QUESTIONS);
    } catch (err) {
      console.error('Saving the study profile failed:', err);
      setError('Your setup could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const next = () => { if (step === QUESTIONS - 1) void save(); else setStep((s) => s + 1); };
  const back = () => { setError(null); setStep((s) => Math.max(0, s - 1)); };

  const title = 'm-0 text-balance text-3xl font-semibold tracking-tight text-[var(--ux-ink)] focus:outline-none sm:text-4xl';
  const lead = 'm-0 mt-3 leading-7 text-[var(--ux-muted)]';

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ux-canvas)] text-[var(--ux-ink)]">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-5 pt-6 sm:px-8">
        <OmnaveLogo size={30} />
        <span className="flex-1" />
        {step < QUESTIONS && <span className="text-sm font-medium text-[var(--ux-muted)]">Step {step + 1} of {QUESTIONS}</span>}
      </header>
      <div className="mx-auto mt-4 w-full max-w-3xl px-5 sm:px-8">
        <div role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={QUESTIONS} aria-valuenow={Math.min(step, QUESTIONS)} className="h-1.5 overflow-hidden rounded-full bg-[var(--ux-border)]">
          <div className="h-full rounded-full bg-[var(--ux-brand)] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(Math.min(step, QUESTIONS) / QUESTIONS) * 100}%` }} />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={step}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex-1"
          >
            {step === 0 && (
              <>
                <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">Let’s set up your workspace</p>
                <h1 ref={heading} tabIndex={-1} className={`${title} mt-2`}>What should we call you?</h1>
                <p className={lead}>Four quick questions, under a minute. You can change any of this later.</p>
                <label htmlFor={`${id}-name`} className="mb-1.5 mt-8 block text-sm font-semibold">Your name</label>
                <input id={`${id}-name`} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && canContinue) next(); }} placeholder="Alex Rivera" maxLength={60} className={FIELD} />
              </>
            )}

            {step === 1 && (
              <>
                <h1 ref={heading} tabIndex={-1} className={title}>What are you studying, {firstName(name) || 'friend'}?</h1>
                <p className={lead}>This picks good subject suggestions for the next step.</p>
                <div role="group" aria-label="Study level" className="mt-8 grid gap-2.5 sm:grid-cols-2">
                  {LEVELS.map(({ value, label, hint }) => (
                    <Choice key={value} selected={level === value} onClick={() => setLevel(value)} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ux-surface)]"><BookOpen className="h-4 w-4" aria-hidden="true" /></span>
                      <span><span className="block font-semibold">{label}</span><span className="block text-sm opacity-75">{hint}</span></span>
                    </Choice>
                  ))}
                </div>
                <label htmlFor={`${id}-course`} className="mb-1.5 mt-6 block text-sm font-semibold">Course or program <span className="font-normal text-[var(--ux-muted)]">(optional)</span></label>
                <input id={`${id}-course`} value={course} onChange={(e) => setCourse(e.target.value)} placeholder="BS Nursing" maxLength={80} className={FIELD} />
              </>
            )}

            {step === 2 && (
              <>
                <h1 ref={heading} tabIndex={-1} className={title}>Which subjects are you working on?</h1>
                <p className={lead}>Each one becomes a one-tap “New note” shortcut on your Home. Add up to {MAX_SUBJECTS}.</p>
                <form
                  className="mt-8 flex gap-2"
                  onSubmit={(e) => { e.preventDefault(); if (draft.trim()) addSubject(draft); }}
                >
                  <label htmlFor={`${id}-subject`} className="sr-only">Add a subject</label>
                  <input id={`${id}-subject`} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a subject and press Enter" maxLength={40} disabled={subjects.length >= MAX_SUBJECTS} className={FIELD} />
                  <button type="submit" disabled={!draft.trim() || subjects.length >= MAX_SUBJECTS} aria-label="Add subject" className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-[var(--ux-brand)] text-white disabled:opacity-40 ${FOCUS}`}><Plus className="h-5 w-5" aria-hidden="true" /></button>
                </form>
                {subjects.length > 0 && (
                  <ul aria-label="Your subjects" className="m-0 mt-4 flex flex-wrap gap-2 p-0">
                    {subjects.map((subject) => (
                      <li key={subject} className="flex list-none items-center gap-1 rounded-full bg-[var(--ux-notes-bg)] py-1 pl-3 pr-1 text-sm font-semibold text-[var(--ux-notes-ink)]">
                        {subject}
                        <button type="button" onClick={() => setSubjects((list) => list.filter((s) => s !== subject))} aria-label={`Remove ${subject}`} className={`flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/60 ${FOCUS}`}><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="m-0 mt-6 text-sm font-semibold">Suggestions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {suggestedSubjects(level).filter((s) => !subjects.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
                    <button key={s} type="button" disabled={subjects.length >= MAX_SUBJECTS} onClick={() => addSubject(s)} className={`inline-flex min-h-[40px] items-center gap-1 rounded-full border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 text-sm font-medium hover:border-[var(--ux-brand)] disabled:opacity-40 ${FOCUS}`}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />{s}
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h1 ref={heading} tabIndex={-1} className={title}>Set a daily goal</h1>
                <p className={lead}>Each card review or quiz attempt counts as one study action. Your progress shows on Home.</p>
                <div role="group" aria-label="Daily goal" className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {GOAL_OPTIONS.map((goal) => (
                    <Choice key={goal} selected={dailyGoal === goal} onClick={() => setDailyGoal(goal)} className="flex min-h-[88px] flex-col items-center justify-center p-3 text-center">
                      <span className="text-2xl font-semibold">{goal}</span>
                      <span className="text-sm opacity-75">a day</span>
                    </Choice>
                  ))}
                </div>
                <button type="button" aria-pressed={dailyGoal === null} onClick={() => setDailyGoal(null)} className={`mt-3 min-h-[44px] rounded-full px-3 text-sm font-semibold ${dailyGoal === null ? 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'} ${FOCUS}`}>No goal for now</button>
              </>
            )}

            {step === QUESTIONS && saved && (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Check className="h-7 w-7" aria-hidden="true" /></span>
                <h1 ref={heading} tabIndex={-1} className={`${title} mt-5`}>You’re all set, {firstName(saved.name)}</h1>
                <p className={lead}>Here’s what your Home will use. Change it any time from Profile.</p>
                <ul className="m-0 mt-8 space-y-3 p-0">
                  <li className="flex list-none items-start gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
                    <span><span className="block font-semibold">{LEVELS.find((l) => l.value === saved.level)?.label ?? 'Studying'}{saved.course ? ` · ${saved.course}` : ''}</span><span className="block text-sm text-[var(--ux-muted)]">Home greets you by name.</span></span>
                  </li>
                  <li className="flex list-none items-start gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><FileText className="h-5 w-5" aria-hidden="true" /></span>
                    <span><span className="block font-semibold">{saved.subjects.length ? saved.subjects.join(', ') : 'No subjects yet'}</span><span className="block text-sm text-[var(--ux-muted)]">{saved.subjects.length ? 'One-tap “New note” shortcuts on Home.' : 'Add subjects later from Profile.'}</span></span>
                  </li>
                  <li className="flex list-none items-start gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]">{saved.dailyGoal ? <Target className="h-5 w-5" aria-hidden="true" /> : <Flame className="h-5 w-5" aria-hidden="true" />}</span>
                    <span><span className="block font-semibold">{saved.dailyGoal ? `${saved.dailyGoal} study actions a day` : 'No daily goal'}</span><span className="block text-sm text-[var(--ux-muted)]">{saved.dailyGoal ? 'Today’s progress shows on Home.' : 'Your streak still counts every study day.'}</span></span>
                  </li>
                </ul>
              </>
            )}
          </motion.section>
        </AnimatePresence>

        {error && <p role="alert" className="m-0 mt-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

        <div className="mt-10 flex items-center gap-2">
          {step > 0 && step < QUESTIONS && <button type="button" onClick={back} className={GHOST}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back</button>}
          <span className="flex-1" />
          {step === 2 && subjects.length === 0 && <button type="button" onClick={next} className={GHOST}>Skip</button>}
          {step < QUESTIONS ? (
            <button type="button" onClick={next} disabled={!canContinue || saving} className={PRIMARY}>
              {saving ? <><LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />Saving…</> : step === QUESTIONS - 1 ? <>Finish setup <Check className="h-5 w-5" aria-hidden="true" /></> : <>Continue <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
            </button>
          ) : (
            <button type="button" onClick={() => router.push('/desk')} className={PRIMARY}>Go to my Home <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
          )}
        </div>
      </main>
    </div>
  );
}
