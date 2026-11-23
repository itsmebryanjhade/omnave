'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ItemSourceRevisions } from './SourceArtifacts';
import { CheckCircle2, CircleHelp, RotateCcw } from 'lucide-react';
import { scoreManualQuiz, type ManualQuiz } from '../quizzes/model';

interface ManualQuizAttemptProps {
  quiz: ManualQuiz;
  onEdit: () => void;
  /** When provided, the finished attempt is saved (local Library). Otherwise the result stays temporary. */
  onRecord?: (attempt: { answers: Record<string, string>; selfGrades: Record<string, boolean>; idempotencyKey: string }) => Promise<void>;
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const primary = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--ux-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ux-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const secondary = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] ${FOCUS}`;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const fieldClass = 'w-full rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2.5 text-sm text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';

export function ManualQuizAttempt({ quiz, onEdit, onRecord }: ManualQuizAttemptProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selfGrades, setSelfGrades] = useState<Record<string, boolean>>({});
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  // One key per completed attempt, so a retry after a failed save never records a second attempt.
  const attemptKey = useRef(globalThis.crypto.randomUUID());
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const question = quiz.questions[index];

  useEffect(() => {
    questionHeading.current?.focus();
  }, [index]);

  const record = async (grades: Record<string, boolean>) => {
    if (!onRecord) return;
    setSaveState('saving');
    setSaveError(null);
    try {
      await onRecord({ answers, selfGrades: grades, idempotencyKey: attemptKey.current });
      setSaveState('saved');
    } catch (error: unknown) {
      setSaveError(error instanceof Error ? error.message : 'Could not save this result.');
      setSaveState('error');
    }
  };

  const advance = (grades: Record<string, boolean> = selfGrades) => {
    if (index === quiz.questions.length - 1) {
      setFinished(true);
      void record(grades); // saved once per finished attempt, using the grades including this last answer
      return;
    }
    setIndex(index + 1);
    setRevealed(false);
    setMessage(null);
  };

  const revealAnswer = () => {
    if (!answers[question.id]?.trim()) {
      setMessage(question.type === 'short-answer' ? 'Enter your answer before revealing the expected answer.' : 'Choose an answer to continue.');
      return;
    }
    setMessage(null);
    setRevealed(true);
  };

  const finishOrAdvance = (gotIt: boolean) => {
    const grades = { ...selfGrades, [question.id]: gotIt };
    setSelfGrades(grades);
    advance(grades);
  };

  if (finished) {
    const result = scoreManualQuiz(quiz, answers, selfGrades);
    const percent = result.total ? Math.round((result.correct / result.total) * 100) : 0;
    return (
      <section className="w-full space-y-4 py-2" aria-labelledby="quiz-result-title">
        <div className="rounded-3xl bg-[var(--ux-quiz-bg)] p-6 text-[var(--ux-quiz-ink)] sm:p-8">
          <p className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /> Quiz complete</p>
          <h2 id="quiz-result-title" className="mt-2 text-2xl font-semibold text-[var(--ux-ink)]">{quiz.title}</h2>
          <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="text-5xl font-semibold tracking-tight">{percent}%</p>
            <p className="pb-1.5 text-lg font-semibold text-[var(--ux-ink)]">{result.correct} correct out of {result.total}</p>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/70" aria-hidden="true">
            <div className="h-full rounded-full bg-[var(--ux-quiz-ink)] transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-4 text-sm text-[var(--ux-ink)]">
            {result.autoScored} objective {result.autoScored === 1 ? 'question was' : 'questions were'} auto-scored; {result.selfScored} short {result.selfScored === 1 ? 'answer was' : 'answers were'} self-graded.
          </p>
          {onRecord ? (
            <p role={saveState === 'error' ? 'alert' : 'status'} className="mt-2 text-sm text-[var(--ux-ink)]">
              {saveState === 'saved' ? 'Result saved on this device.' : saveState === 'error' ? (
                <>
                  {saveError}{' '}
                  <button type="button" onClick={() => void record(selfGrades)} className={secondary}>Retry saving</button>
                </>
              ) : 'Saving result…'}
            </p>
          ) : (
            <p className="mt-2 text-sm text-[var(--ux-muted)]">This result is temporary and was not saved to your account.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => { setIndex(0); setAnswers({}); setSelfGrades({}); setRevealed(false); setFinished(false); setSaveState('idle'); attemptKey.current = globalThis.crypto.randomUUID(); }} className={primary}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
          <button type="button" onClick={onEdit} className={secondary}>Edit quiz</button>
        </div>
      </section>
    );
  }

  if (!question) return <p role="alert" className="p-5 text-sm text-rose-800">This quiz has no questions. Return to the editor to add one.</p>;

  const options = question.type === 'true-false' ? ['true', 'false'] : question.options;
  const isCorrect = answers[question.id] === question.correctAnswer;
  const total = quiz.questions.length;
  const optionLabel = (option: string) => question.type === 'true-false' ? (option === 'true' ? 'True' : 'False') : option;

  return (
    <section className="w-full space-y-4 py-2" aria-labelledby="quiz-attempt-title">
      <header className="flex items-center gap-3">
        <h2 id="quiz-attempt-title" className="sr-only">Practice quiz: {quiz.title}</h2>
        <div role="progressbar" aria-label="Quiz progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ux-border)]">
          <div className="h-full rounded-full bg-[var(--ux-quiz-ink)] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${((index + (revealed ? 1 : 0)) / total) * 100}%` }} />
        </div>
        <p className="shrink-0 text-sm font-medium text-[var(--ux-ink)]">{index + 1} of {total}</p>
        <button type="button" onClick={onEdit} className={secondary}>Edit quiz</button>
      </header>

      <div className="space-y-5 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5 sm:p-7">
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-[var(--ux-quiz-bg)] px-2.5 py-1 text-[var(--ux-quiz-ink)]">{question.type === 'multiple-choice' ? 'Multiple choice' : question.type === 'true-false' ? 'True or false' : 'Short answer'}</span>
          <span className="rounded-full bg-[var(--ux-canvas)] px-2.5 py-1 capitalize text-[var(--ux-muted)]">{question.difficulty}</span>
        </div>
        <h3 ref={questionHeading} tabIndex={-1} className="text-xl font-semibold leading-snug text-[var(--ux-ink)] focus:outline-none">{question.prompt}</h3>
        <ItemSourceRevisions sourceRefs={question.sourceRefs} source={question.source}/>

        {question.type === 'short-answer' ? (
          <div className="space-y-3">
            <label htmlFor={`attempt-answer-${question.id}`} className="block text-sm font-medium text-[var(--ux-ink)]">Your answer</label>
            <textarea id={`attempt-answer-${question.id}`} value={answers[question.id] ?? ''} onChange={(event) => { setAnswers({ ...answers, [question.id]: event.target.value }); setMessage(null); }} className={fieldClass} rows={3} disabled={revealed} placeholder="Write what you remember, then reveal the expected answer" />
            {!revealed ? (
              <button type="button" onClick={revealAnswer} className={primary}>Reveal expected answer</button>
            ) : (
              <div className="space-y-3 rounded-2xl bg-[var(--ux-notes-bg)] p-4" aria-live="polite">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ux-brand-hover)]">Expected answer</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ux-ink)]">{question.correctAnswer}</p>
                </div>
                {question.explanation.trim() && <p className="text-sm text-[var(--ux-ink)]">{question.explanation}</p>}
                <p className="text-sm font-medium text-[var(--ux-ink)]">Did you get it?</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => finishOrAdvance(true)} className={`inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 ${FOCUS}`}>I got it</button>
                  <button type="button" onClick={() => finishOrAdvance(false)} className={secondary}>Not yet</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <fieldset className="space-y-2.5">
            <legend className="sr-only">Choose an answer</legend>
            {options.map((option, optionIndex) => {
              const checked = answers[question.id] === option;
              const correct = option === question.correctAnswer;
              const look = revealed && correct ? 'border-emerald-300 bg-emerald-50'
                : revealed && checked ? 'border-amber-300 bg-amber-50'
                : checked ? 'border-[var(--ux-brand)] bg-[var(--ux-notes-bg)]'
                : 'border-[var(--ux-border)] hover:bg-[var(--ux-canvas)]';
              return (
                <label key={`${question.id}-${optionIndex}`} className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 text-base text-[var(--ux-ink)] transition-colors focus-within:ring-2 focus-within:ring-[var(--ux-brand)] ${look}`}>
                  <input type="radio" name={`attempt-${question.id}`} value={option} checked={checked} onChange={() => { setAnswers({ ...answers, [question.id]: option }); setMessage(null); }} disabled={revealed} className="sr-only" />
                  <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${checked ? 'bg-[var(--ux-brand)] text-white' : 'bg-[var(--ux-canvas)] text-[var(--ux-muted)]'}`}>{LETTERS[optionIndex] ?? optionIndex + 1}</span>
                  <span className="min-w-0 flex-1">{optionLabel(option)}</span>
                  {revealed && correct && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-label="Correct answer" />}
                </label>
              );
            })}
            {!revealed ? (
              <button type="button" onClick={revealAnswer} disabled={!answers[question.id]} className={`mt-2 ${primary}`}>Check answer</button>
            ) : (
              <div className={`mt-3 space-y-2 rounded-2xl p-4 ${isCorrect ? 'bg-emerald-50' : 'bg-amber-50'}`} aria-live="polite">
                <p className="font-semibold text-[var(--ux-ink)]">{isCorrect ? 'Correct' : `Not quite — the answer is ${optionLabel(question.correctAnswer)}`}</p>
                {question.explanation.trim() && <p className="text-sm text-[var(--ux-ink)]">{question.explanation}</p>}
                <button type="button" onClick={() => advance()} className={`mt-1 ${primary}`}>{index === total - 1 ? 'See results' : 'Continue'}</button>
              </div>
            )}
          </fieldset>
        )}

        {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
      </div>
      <p className="flex items-start gap-2 text-xs text-[var(--ux-muted)]"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Short answers are self-graded after you reveal the expected answer; Omnave does not guess whether free text is correct.</p>
    </section>
  );
}
