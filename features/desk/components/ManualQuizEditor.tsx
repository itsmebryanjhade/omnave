'use client';

import React from 'react';
import { ItemSourceRevisions } from './SourceArtifacts';
import { Segmented } from '@/components/ds/controls';
import { ArrowDown, ArrowUp, CircleHelp, Plus, Trash2 } from 'lucide-react';
import { moveManualQuizQuestion, type ManualQuiz, type ManualQuizDifficulty, type ManualQuizQuestion, type ManualQuizQuestionType } from '../quizzes/model';

interface ManualQuizEditorProps {
  titleReadOnly?: boolean;
  fixedQuestions?: boolean;
  startLabel?: string;
  quiz: ManualQuiz;
  isSaved: boolean;
  /** Wording for the saved state; defaults to the account wording. */
  savedLabel?: string;
  isSaving: boolean;
  saveLabel: string;
  hasConflict: boolean;
  validationMessage: string | null;
  onChange: (quiz: ManualQuiz) => void;
  onSave: () => void;
  onReload: () => void;
  onStart: () => void;
  /** Finished attempts on this device; null while unknown or not tracked. */
  attemptCount?: number | null;
  /** An extra action shown in the header, beside the save and attempt chips. */
  headerAction?: React.ReactNode;
}

const fieldClass = 'min-h-[44px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2.5 text-sm text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const QUESTION_TYPES = [{ value: 'multiple-choice', label: 'Multiple choice' }, { value: 'true-false', label: 'True or false' }, { value: 'short-answer', label: 'Short answer' }] as const;
const DIFFICULTY = [{ value: 'easy', label: 'Easy' }, { value: 'moderate', label: 'Moderate' }, { value: 'hard', label: 'Hard' }] as const;
const smallButtonClass ='inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:cursor-not-allowed disabled:opacity-40';

function createQuestion(): ManualQuizQuestion {
  return {
    id: globalThis.crypto.randomUUID(),
    type: 'multiple-choice',
    prompt: '',
    options: ['', ''],
    correctAnswer: '',
    explanation: '',
    difficulty: 'moderate',
  };
}

export function ManualQuizEditor({
  startLabel = 'Start quiz',
  quiz,
  isSaved,
  savedLabel = 'Saved to your account',
  isSaving,
  saveLabel,
  hasConflict,
  validationMessage,
  onChange,
  onSave,
  onReload,
  onStart,
  attemptCount = null,
  headerAction,
  titleReadOnly = false,
  fixedQuestions = false,
}: ManualQuizEditorProps) {
  const updateQuiz = (patch: Partial<ManualQuiz>) => onChange({ ...quiz, ...patch });
  const updateQuestion = (index: number, patch: Partial<ManualQuizQuestion>) => {
    onChange({
      ...quiz,
      questions: quiz.questions.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    });
  };

  const changeQuestionType = (index: number, type: ManualQuizQuestionType) => {
    updateQuestion(index, {
      type,
      options: type === 'multiple-choice' ? ['', ''] : type === 'true-false' ? ['true', 'false'] : [],
      correctAnswer: type === 'true-false' ? 'true' : '',
    });
  };

  const appendQuestion = () => updateQuiz({ questions: [...quiz.questions, createQuestion()] });

  const moveQuestion = (from: number, to: number) => {
    const questions = moveManualQuizQuestion(quiz.questions, from, to);
    if (questions !== quiz.questions) updateQuiz({ questions });
  };

  const setOption = (questionIndex: number, optionIndex: number, value: string) => {
    const question = quiz.questions[questionIndex];
    const options = question.options.map((option, index) => index === optionIndex ? value : option);
    updateQuestion(questionIndex, {
      options,
      correctAnswer: Boolean(question.options[optionIndex]) && question.correctAnswer === question.options[optionIndex]
        ? value
        : question.correctAnswer,
    });
  };

  return (
    <section className="w-full space-y-5 py-2" aria-labelledby="manual-quiz-title">
      <header className="flex flex-col gap-4 rounded-3xl bg-[var(--ux-quiz-bg)] p-5 text-[var(--ux-quiz-ink)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white"><CircleHelp className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <h2 id="manual-quiz-title" className="text-xl font-semibold text-[var(--ux-ink)]">Practice quiz</h2>
            <p className="mt-1 text-sm text-[var(--ux-ink)]">Write your own questions and answers. Nothing is generated automatically.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span role="status" className="rounded-full bg-white px-3 py-1.5">{isSaved ? savedLabel : 'Unsaved changes'}</span>
          {attemptCount !== null && <span className="rounded-full bg-white px-3 py-1.5">{attemptCount} {attemptCount === 1 ? 'attempt' : 'attempts'} finished</span>}
          {headerAction}
        </div>
      </header>

      <div className="space-y-2">
        <label htmlFor="manual-quiz-title-input" className="block text-sm font-medium text-[var(--ux-ink)]">Quiz title</label>
        <input
          id="manual-quiz-title-input"
          value={quiz.title}
          readOnly={titleReadOnly}
          maxLength={120}
          onChange={(event) => updateQuiz({ title: event.target.value })}
          className={fieldClass}
          placeholder="e.g. Cell biology review"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-[var(--ux-ink)]">Questions ({quiz.questions.length})</h3>
        <button type="button" disabled={fixedQuestions} onClick={appendQuestion} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 py-2 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add question
        </button>
      </div>

      {quiz.questions.map((question, index) => (
        <fieldset key={question.id} className="space-y-4 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5 sm:p-6">
          <legend className="sr-only">Question {index + 1}</legend>
          <ItemSourceRevisions sourceRefs={question.sourceRefs} source={question.source}/>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 font-semibold text-[var(--ux-ink)]"><span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ux-quiz-bg)] text-sm text-[var(--ux-quiz-ink)]">{index + 1}</span>Question {index + 1}</h4>
            <div className={fixedQuestions?'hidden':'flex items-center gap-1'}>
              <button type="button" className={smallButtonClass} onClick={() => moveQuestion(index, index - 1)} disabled={index === 0} aria-label={`Move question ${index + 1} up`}>
                <ArrowUp className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Move up</span>
              </button>
              <button type="button" className={smallButtonClass} onClick={() => moveQuestion(index, index + 1)} disabled={index === quiz.questions.length - 1} aria-label={`Move question ${index + 1} down`}>
                <ArrowDown className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Move down</span>
              </button>
              <button type="button" className={`${smallButtonClass} text-rose-700 hover:bg-rose-50`} onClick={() => updateQuiz({ questions: quiz.questions.filter((_, questionIndex) => questionIndex !== index) })} aria-label={`Delete question ${index + 1}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Delete</span>
              </button>
            </div>
          </div>

          {/* Segmented pills instead of native menus: every choice is visible and one tap away. */}
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-[var(--ux-ink)]">Question type</span>
              <Segmented<ManualQuizQuestionType> label={`Question ${index + 1} type`} value={question.type} onChange={(type) => changeQuestionType(index, type)} options={QUESTION_TYPES} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-[var(--ux-ink)]">Difficulty</span>
              <Segmented<ManualQuizDifficulty> label={`Question ${index + 1} difficulty`} value={question.difficulty} onChange={(difficulty) => updateQuestion(index, { difficulty })} options={DIFFICULTY} />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor={`quiz-prompt-${question.id}`} className="block text-sm font-medium text-[var(--ux-ink)]">Question</label>
            <textarea id={`quiz-prompt-${question.id}`} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} className={fieldClass} rows={2} maxLength={4000} placeholder="Write a clear question" />
          </div>

          {question.type === 'multiple-choice' && (
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-[var(--ux-ink)]">Answer choices — select the correct answer</legend>
              {question.options.map((option, optionIndex) => (
                <div key={`${question.id}-option-${optionIndex}`} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct-${question.id}`}
                    value={option}
                    checked={Boolean(option) && question.correctAnswer === option}
                    onChange={() => updateQuestion(index, { correctAnswer: option })}
                    aria-label={`Mark choice ${optionIndex + 1} as correct`}
                    className="h-4 w-4 accent-[var(--ux-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
                  />
                  <input value={option} onChange={(event) => setOption(index, optionIndex, event.target.value)} className={`${fieldClass} min-w-0 flex-1`} aria-label={`Choice ${optionIndex + 1}`} placeholder={`Choice ${optionIndex + 1}`} />
                  {question.options.length > 2 && (
                    <button type="button" onClick={() => updateQuestion(index, { options: question.options.filter((_, i) => i !== optionIndex), correctAnswer: question.correctAnswer === option ? '' : question.correctAnswer })} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]" aria-label={`Delete choice ${optionIndex + 1}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => updateQuestion(index, { options: [...question.options, ''] })} className={smallButtonClass}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add choice
              </button>
            </fieldset>
          )}

          {question.type === 'true-false' && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-[var(--ux-ink)]">Correct answer</legend>
              {['true', 'false'].map((answer) => (
                <label key={answer} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--ux-border)] px-3 text-sm text-[var(--ux-ink)]">
                  <input type="radio" name={`true-false-${question.id}`} value={answer} checked={question.correctAnswer === answer} onChange={() => updateQuestion(index, { correctAnswer: answer })} className="h-4 w-4 accent-[var(--ux-brand)]" />
                  {answer === 'true' ? 'True' : 'False'}
                </label>
              ))}
            </fieldset>
          )}

          {question.type === 'short-answer' && (
            <div className="space-y-2">
              <label htmlFor={`quiz-answer-${question.id}`} className="block text-sm font-medium text-[var(--ux-ink)]">Expected answer (shown during review)</label>
              <textarea id={`quiz-answer-${question.id}`} value={question.correctAnswer} onChange={(event) => updateQuestion(index, { correctAnswer: event.target.value })} className={fieldClass} rows={2} maxLength={4000} placeholder="Write the answer learners should compare against" />
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor={`quiz-explanation-${question.id}`} className="block text-sm font-medium text-[var(--ux-ink)]">Explanation (optional)</label>
            <textarea id={`quiz-explanation-${question.id}`} value={question.explanation} onChange={(event) => updateQuestion(index, { explanation: event.target.value })} className={fieldClass} rows={2} maxLength={4000} placeholder="Add a helpful explanation" />
          </div>
        </fieldset>
      ))}

      {validationMessage && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{validationMessage}</p>}
      {hasConflict && <button type="button" onClick={onReload} disabled={isSaving} className={smallButtonClass}>Discard my edits and reload the saved quiz</button>}

      <footer className="sticky bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 flex items-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] p-2 md:bottom-4">
        <span className="hidden px-3 text-sm text-[var(--ux-muted)] sm:inline">{quiz.questions.length} {quiz.questions.length === 1 ? 'question' : 'questions'}</span>
        <span className="flex-1" aria-hidden="true" />
        <button type="button" onClick={onSave} disabled={isSaving || isSaved} className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:cursor-default disabled:opacity-60">
          {isSaving ? 'Saving…' : isSaved ? 'Saved' : saveLabel}
        </button>
        <button type="button" onClick={onStart} disabled={!isSaved} title={isSaved ? undefined : 'Save the quiz to start it'} className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--ux-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ux-brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:cursor-not-allowed disabled:opacity-50">
          {startLabel}
        </button>
      </footer>
    </section>
  );
}
