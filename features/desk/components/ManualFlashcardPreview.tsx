'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Layers, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { SaveStatus } from './SaveStatus';
import { ItemSourceRevisions } from './SourceArtifacts';
import type { SaveState } from '../types';
import type { ManualFlashcardSet } from '../flashcards/model';
import { hostedFlashcardStorage, type FlashcardStorage } from '../storage/flashcardStorage';
import {
  createFlashcardReviewState,
  getFlashcardReviewProgress,
  getFlashcardReviewStatus,
  moveFlashcardCard,
  navigateFlashcardReview,
  flipFlashcardReview,
  rateFlashcardReview,
  validateFlashcardSet,
  type FlashcardRating,
  type FlashcardReviewSession,
  type ManualFlashcard,
} from '../flashcards/model';

interface ManualFlashcardFlowProps {
  renderRegeneration?: (set:ManualFlashcardSet,onBack:()=>void,onUpdated:(set:ManualFlashcardSet)=>void)=>React.ReactNode;
  /** Tells the page whether the set is being edited, reviewed or regenerated. */
  onModeChange?: (mode: 'edit' | 'review' | 'regenerate') => void;
  /** Shown only outside a workspace; inside one the workspace header goes back. */
  onBack?: () => void;
  variant?: 'preview' | 'account';
  initialSet?: ManualFlashcardSet;
  onWorkspaceCreated?: (workspaceId: string) => void;
  onTitleSaved?: (title: string) => void;
  /** Defaults to the account API; the local Library passes its own store. */
  storage?: FlashcardStorage;
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const primary = `inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--ux-brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ux-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${FOCUS}`;
const secondary = `inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 text-sm font-semibold text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-canvas)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${FOCUS}`;
const ghost = `inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-canvas)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${FOCUS}`;
const iconButton = `inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full px-2 text-sm font-medium text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] disabled:opacity-40 ${FOCUS}`;
const textareaClass = `min-h-[80px] w-full resize-y rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-3 text-sm font-normal leading-6 text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] disabled:bg-[var(--ux-canvas)] sm:min-h-[104px] ${FOCUS}`;

const RATINGS: { value: FlashcardRating; label: string; className: string }[] = [
  { value: 'again', label: 'Again', className: 'bg-rose-50 text-rose-800 hover:bg-rose-100' },
  { value: 'hard', label: 'Hard', className: 'bg-amber-50 text-amber-800 hover:bg-amber-100' },
  { value: 'good', label: 'Good', className: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' },
  { value: 'easy', label: 'Easy', className: 'bg-[var(--ux-notes-bg)] text-[var(--ux-brand-hover)] hover:bg-purple-100' },
];

function newCard(): ManualFlashcard {
  return { id: globalThis.crypto.randomUUID(), front: '', back: '' };
}

export function ManualFlashcardFlow({
  onBack,
  variant = 'preview',
  initialSet,
  onWorkspaceCreated,
  onTitleSaved,
  storage = hostedFlashcardStorage,
  renderRegeneration,
  onModeChange,
}: ManualFlashcardFlowProps) {
  const isPreview = variant === 'preview';
  const [setId, setSetId] = useState<string | null>(initialSet?.id ?? (isPreview ? 'preview-flashcard-set' : null));
  const [version, setVersion] = useState<number | null>(initialSet?.version ?? null);
  const [title, setTitle] = useState(initialSet?.title ?? '');
  const [cards, setCards] = useState<ManualFlashcard[]>(initialSet?.cards ?? []);
  const [saveState, setSaveState] = useState<SaveState>(isPreview || !initialSet ? 'dirty' : 'saved');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [simulateSaveError, setSimulateSaveError] = useState(false);
  const [mode, setMode] = useState<'edit' | 'review' | 'regenerate'>('edit');
  useEffect(() => { onModeChange?.(mode); }, [mode, onModeChange]);
  const [savedSet,setSavedSet]=useState<ManualFlashcardSet|null>(initialSet??null);
  const [review, setReview] = useState(createFlashcardReviewState);
  const [session, setSession] = useState<FlashcardReviewSession | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [ratingRetry, setRatingRetry] = useState<{ cardId: string; rating: FlashcardRating; idempotencyKey: string } | null>(null);
  const [isRatingSaving, setIsRatingSaving] = useState(false);
  const [isStartingReview, setIsStartingReview] = useState(false);
  // State updates are not visible to a second tap in the same tick, so guard saves with a ref.
  const ratingInFlight = useRef(false);

  const markDirty = () => {
    setSaveState('dirty');
    setValidationMessage(null);
    setSaveErrorMessage(null);
  };

  const handleCreateNewSet = () => {
    setSetId(globalThis.crypto.randomUUID());
    setVersion(null);
    setTitle('');
    setCards([]);
    setSaveState('dirty');
    setValidationMessage(null);
    setSimulateSaveError(false);
    setMode('edit');
    setReview(createFlashcardReviewState());
    setSession(null);
  };

  const handleBack = () => {
    const hasUnsavedChanges = saveState === 'dirty' || saveState === 'error';
    const shouldConfirm = isPreview
      ? Boolean(title.trim() || cards.length > 0)
      : hasUnsavedChanges;
    if (shouldConfirm && !window.confirm(isPreview ? 'This preview resets when you leave. Leave this set?' : 'Leave without saving these flashcard changes?')) return;
    onBack?.();
  };

  const handleSave = async () => {
    const problem = validateFlashcardSet(title, cards);
    if (problem) {
      setValidationMessage(problem);
      return;
    }

    if (!isPreview) {
      setSaveState('saving');
      setSaveErrorMessage(null);
      try {
        if (setId && version !== null) {
          const saved = await storage.saveSet(setId, { expectedVersion: version, title, cards });
          setSavedSet(saved);
          setVersion(saved.version);
          setTitle(saved.title);
          setCards(saved.cards);
          onTitleSaved?.(saved.title);
        } else {
          const created = await storage.createSet(title, cards);
          setSavedSet(created.set);
          setSetId(created.set.id);
          setVersion(created.set.version);
          setTitle(created.set.title);
          setCards(created.set.cards);
          onTitleSaved?.(created.set.title);
          onWorkspaceCreated?.(created.workspace.id);
        }
        setSession(null);
        setReview(createFlashcardReviewState());
        setRatingRetry(null);
        setSaveState('saved');
      } catch (error: unknown) {
        const isConflict = typeof error === 'object' && error !== null && 'status' in error && error.status === 409;
        setSaveErrorMessage(error instanceof Error ? error.message : 'Unable to save this flashcard set.');
        setSaveState(isConflict ? 'conflict' : 'error');
      }
      return;
    }

    setSaveState('saving');
    const shouldFail = simulateSaveError;
    setSimulateSaveError(false);
    window.setTimeout(() => setSaveState(shouldFail ? 'error' : 'saved'), 400);
  };

  const handleStartReview = async () => {
    if (saveState !== 'saved' || validateFlashcardSet(title, cards)) return;
    setReviewError(null);
    setRatingRetry(null);
    try {
      if (!isPreview) {
        if (!setId) return;
        setIsStartingReview(true);
        const started = await storage.startSession(setId);
        setReview(createFlashcardReviewState());
        setSession({ ...started, events: [] });
      } else {
        setReview(createFlashcardReviewState());
        setSession({
          id: globalThis.crypto.randomUUID(),
          setId: setId ?? 'preview-flashcard-set',
          startedAt: new Date().toISOString(),
          completedAt: null,
          events: [],
        });
      }
      setMode('review');
    } catch (error: unknown) {
      setReviewError(error instanceof Error ? error.message : 'Unable to start this review.');
    } finally {
      setIsStartingReview(false);
    }
  };

  const handleRating = async (rating: FlashcardRating, retry = false) => {
    const card = cards[review.index];
    if (!card || !review.isFlipped || isRatingSaving) return;
    const pending = retry && ratingRetry?.cardId === card.id && ratingRetry.rating === rating
      ? ratingRetry
      : { cardId: card.id, rating, idempotencyKey: globalThis.crypto.randomUUID() };
    setReviewError(null);

    if (!isPreview) {
      if (!session) {
        setReviewError('This review session is unavailable. Return to the set and start a new review.');
        return;
      }
      if (ratingInFlight.current) return;
      ratingInFlight.current = true;
      setRatingRetry(pending);
      setIsRatingSaving(true);
      try {
        await storage.recordEvent(session.id, pending);
        const next = rateFlashcardReview(review, cards, rating);
        const isComplete = getFlashcardReviewStatus(next, cards) === 'complete';
        if (isComplete) await storage.completeSession(session.id);
        setReview(next);
        setSession((current) => current ? {
          ...current,
          events: next.events,
          completedAt: isComplete ? new Date().toISOString() : null,
        } : current);
        setRatingRetry(null);
      } catch (error: unknown) {
        setReviewError(error instanceof Error ? error.message : 'Unable to save this rating.');
      } finally {
        ratingInFlight.current = false;
        setIsRatingSaving(false);
      }
      return;
    }

    const next = rateFlashcardReview(review, cards, rating);
    if (next === review) return;
    setReview(next);
    setRatingRetry(null);
    const completedAt = getFlashcardReviewStatus(next, cards) === 'complete'
      ? new Date().toISOString()
      : null;
    setSession((current) => current
      ? {
          ...current,
          events: next.events,
          completedAt,
        }
      : current);
  };

  const handleRestartReview = () => {
    if (!isPreview) {
      void handleStartReview();
      return;
    }
    setReview(createFlashcardReviewState());
    const startedAt = new Date().toISOString();
    setSession((current) => current ? { ...current, startedAt, completedAt: null, events: [] } : current);
  };

  if(mode==='regenerate'&&savedSet&&renderRegeneration)return <>{renderRegeneration(savedSet,()=>setMode('edit'),updated=>{setSavedSet(updated);setVersion(updated.version);setTitle(updated.title);setCards(updated.cards);setSaveState('saved');setSession(null);setReview(createFlashcardReviewState());setMode('edit');})}</>;
  if (mode === 'review') {
    const status = getFlashcardReviewStatus(review, cards);
    const progress = getFlashcardReviewProgress(review, cards);
    const card = cards[review.index];
    const previousRating = card && review.events.find((event) => event.cardId === card.id)?.rating;
    const locked = isRatingSaving || Boolean(ratingRetry);

    return (
      <section className="w-full space-y-4 py-2">
        {status === 'empty' ? (
          <section className="rounded-3xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] p-8 text-center">
            <h2 className="text-xl font-semibold text-[var(--ux-ink)]">No cards to review yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--ux-muted)]">
              Add your own questions and answers first. Nothing is created automatically.
            </p>
            <button type="button" onClick={() => setMode('edit')} className={`mt-5 ${primary}`}>Add cards</button>
          </section>
        ) : status === 'complete' ? (
          <section className="space-y-4">
            <div className="rounded-3xl bg-[var(--ux-cards-bg)] p-6 text-[var(--ux-cards-ink)] sm:p-8">
              <p className="flex items-center gap-2 text-sm font-semibold"><Check className="h-5 w-5" aria-hidden="true" /> Review complete</p>
              <h2 className="mt-2 text-2xl font-semibold text-[var(--ux-ink)]">{title.trim()}</h2>
              <p className="mt-1 text-sm text-[var(--ux-ink)]">You rated all {progress.total} {progress.total === 1 ? 'card' : 'cards'}.</p>
              <ul aria-label="Rating breakdown" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RATINGS.map((rating) => (
                  <li key={rating.value} className="rounded-2xl bg-white/80 px-4 py-3">
                    <span className="block text-2xl font-semibold text-[var(--ux-ink)]">{review.events.filter((event) => event.rating === rating.value).length}</span>
                    <span className="text-sm text-[var(--ux-ink)]">{rating.label}</span>
                  </li>
                ))}
              </ul>
              {reviewError && <p role="alert" className="mt-3 text-sm text-rose-700">{reviewError}</p>}
              {isPreview && <p className="mt-3 text-xs text-[var(--ux-muted)]">This preview session is temporary and will reset when you leave.</p>}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={handleRestartReview} disabled={isStartingReview} className={primary}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {isStartingReview ? 'Starting…' : 'Review again'}
              </button>
              <button type="button" onClick={() => setMode('edit')} className={secondary}>Edit set</button>
              {isPreview && <button type="button" onClick={handleCreateNewSet} className={secondary}>Create another set</button>}
            </div>
          </section>
        ) : card ? (
          <>
            <header className="flex items-center gap-3">
              <h2 className="sr-only">{isPreview ? 'Flashcard review, preview only' : 'Flashcard review'}: {title.trim()}</h2>
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ux-border)]"
                role="progressbar"
                aria-label="Review progress"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.reviewed}
              >
                <div className="h-full rounded-full bg-[var(--ux-cards-ink)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${(progress.reviewed / progress.total) * 100}%` }} />
              </div>
              <span className="shrink-0 text-sm font-medium text-[var(--ux-ink)]" aria-live="polite">{progress.reviewed} of {progress.total} rated</span>
              <button type="button" onClick={() => setMode('edit')} disabled={locked} className={secondary}>Edit set</button>
            </header>

            <ItemSourceRevisions sourceRefs={card.sourceRefs} source={card.source}/>
            <div className="[perspective:1200px]">
              <button
                type="button"
                onClick={() => setReview((current) => flipFlashcardReview(current, cards.length))}
                disabled={locked}
                aria-label={review.isFlipped ? 'Show question' : 'Reveal answer'}
                className={`relative flex min-h-[320px] w-full items-center justify-center rounded-3xl text-center transition-transform duration-300 motion-reduce:transition-none [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] sm:min-h-[420px] ${review.isFlipped ? '[transform:rotateY(180deg)]' : ''}`}
              >
                <span className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-8 [backface-visibility:hidden]" aria-hidden={review.isFlipped}>
                  <span className="mb-4 rounded-full bg-[var(--ux-cards-bg)] px-3 py-1 text-xs font-semibold text-[var(--ux-cards-ink)]">Question · card {review.index + 1} of {progress.total}</span>
                  <span className="max-w-3xl whitespace-pre-wrap text-2xl font-semibold leading-relaxed text-[var(--ux-ink)] sm:text-3xl">{card.front}</span>
                  <span className="mt-8 text-sm text-[var(--ux-muted)]">Tap the card to reveal the answer</span>
                </span>
                <span className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-[var(--ux-cards-bg)] p-8 [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden={!review.isFlipped}>
                  <span className="mb-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--ux-cards-ink)]">Answer</span>
                  <span className="max-w-3xl whitespace-pre-wrap text-xl leading-relaxed text-[var(--ux-ink)] sm:text-2xl">{card.back}</span>
                  <span className="mt-8 text-sm text-[var(--ux-ink)]">Tap the card to show the question</span>
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => setReview((current) => navigateFlashcardReview(current, -1, cards.length))} disabled={review.index === 0 || locked} className={ghost}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
              </button>
              <p className="order-last w-full text-center text-xs font-medium text-[var(--ux-muted)] sm:order-none sm:w-auto" aria-live="polite">{previousRating ? `Last rating: ${previousRating}` : review.isFlipped ? 'How well did you remember it?' : 'Reveal the answer to choose a rating.'}</p>
              <button type="button" onClick={() => setReview((current) => navigateFlashcardReview(current, 1, cards.length))} disabled={review.index === cards.length - 1 || locked} className={ghost}>
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {review.isFlipped && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RATINGS.map((rating) => (
                  <button
                    key={rating.value}
                    type="button"
                    aria-pressed={previousRating === rating.value}
                    onClick={() => void handleRating(rating.value)}
                    disabled={locked}
                    className={`inline-flex min-h-[52px] items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors motion-reduce:transition-none ${FOCUS} ${rating.className}`}
                  >
                    {rating.label}
                  </button>
                ))}
              </div>
            )}
            {reviewError && (
              <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <p>{reviewError}</p>
                {ratingRetry && (
                  <button type="button" onClick={() => void handleRating(ratingRetry.rating, true)} disabled={isRatingSaving} className="mt-2 inline-flex min-h-[44px] items-center rounded-full px-3 font-semibold text-rose-900 underline disabled:opacity-50">Retry rating</button>
                )}
              </div>
            )}
          </>
        ) : null}

        {isPreview && <p className="text-center text-xs text-[var(--ux-muted)]">Ratings are mock review activity; nothing is sent or saved to your account.</p>}
        <span className="sr-only" aria-live="polite">{session?.completedAt ? 'Review session complete.' : ''}</span>
      </section>
    );
  }

  const isSavedSet = !isPreview && setId && version !== null;

  return (
    <section className="w-full space-y-4 py-2">
      {(onBack || isPreview) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onBack && (
            <button type="button" onClick={handleBack} className={ghost}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {isPreview ? 'Back to Desk preview' : 'Back to Desk'}
            </button>
          )}
          {isPreview && <span className="rounded-full bg-[var(--ux-notes-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ux-brand)]">Preview only · resets when you leave</span>}
        </div>
      )}

      <div className={`grid gap-4 ${isPreview ? 'lg:grid-cols-[minmax(0,1fr)_260px]' : ''}`}>
        <section className="min-w-0 space-y-4">
          <header className="flex flex-col gap-4 rounded-3xl bg-[var(--ux-cards-bg)] p-5 text-[var(--ux-cards-ink)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white"><Layers className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <h2 className="text-xl font-semibold text-[var(--ux-ink)]">{isSavedSet ? 'Flashcards' : 'New flashcard set'}</h2>
                <p className="mt-1 text-sm text-[var(--ux-ink)]">Write your own questions and answers. Add as many cards as you need; no source or AI generation is required.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold">{cards.length} {cards.length === 1 ? 'card' : 'cards'}</span>
              {renderRegeneration&&savedSet&&<button type="button" className={`${secondary} min-h-[36px] border-transparent px-3 text-xs`} disabled={saveState!=='saved'} onClick={()=>setMode('regenerate')}>Regenerate selected content</button>}
            </div>
          </header>
          <div className="space-y-2">
            <label htmlFor="flashcard-set-title" className="block text-sm font-medium text-[var(--ux-ink)]">Set title</label>
            <input
              id="flashcard-set-title"
              value={title}
              maxLength={120}
              disabled={saveState === 'saving'}
              onChange={(event) => { setTitle(event.target.value); markDirty(); }}
              placeholder="For example, Cell biology"
              className={`min-h-[48px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-base text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] disabled:bg-[var(--ux-canvas)] ${FOCUS}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--ux-ink)]">Cards ({cards.length})</h2>
            <button type="button" onClick={() => { setCards((current) => [...current, newCard()]); markDirty(); }} disabled={saveState === 'saving'} className={secondary}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add card
            </button>
          </div>

          {cards.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] px-5 py-10 text-center">
              <p className="font-medium text-[var(--ux-ink)]">No cards yet</p>
              <p className="mt-1 text-sm text-[var(--ux-muted)]">Start by adding a question and its answer. You choose what goes in this set.</p>
              {isPreview && <button type="button" onClick={() => setMode('review')} className={`mt-3 ${ghost}`}>Preview empty review state</button>}
            </div>
          ) : (
            <div className="space-y-3">
              {cards.map((card, index) => (
                <article key={card.id} className="space-y-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ux-ink)]">
                      <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]">{index + 1}</span>
                      Card {index + 1}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" onClick={() => { setCards((current) => moveFlashcardCard(current, index, index - 1)); markDirty(); }} disabled={index === 0 || saveState === 'saving'} aria-label={`Move card ${index + 1} up`} className={iconButton}>
                        <ArrowUp className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Move up</span>
                      </button>
                      <button type="button" onClick={() => { setCards((current) => moveFlashcardCard(current, index, index + 1)); markDirty(); }} disabled={index === cards.length - 1 || saveState === 'saving'} aria-label={`Move card ${index + 1} down`} className={iconButton}>
                        <ArrowDown className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Move down</span>
                      </button>
                      <button type="button" onClick={() => { setCards((current) => current.filter(({ id }) => id !== card.id)); markDirty(); }} disabled={saveState === 'saving'} aria-label={`Delete card ${index + 1}`} className={`${iconButton} text-rose-700 hover:bg-rose-50`}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Delete</span>
                      </button>
                    </div>
                  </header>

                  <ItemSourceRevisions sourceRefs={card.sourceRefs} source={card.source}/>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium text-[var(--ux-ink)]">
                      <span className="block">Question / front</span>
                      <textarea
                        value={card.front}
                        maxLength={4000}
                        disabled={saveState === 'saving'}
                        onChange={(event) => { setCards((current) => current.map((item) => item.id === card.id ? { ...item, front: event.target.value } : item)); markDirty(); }}
                        placeholder="Write a question or prompt"
                        className={textareaClass}
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-[var(--ux-ink)]">
                      <span className="block">Answer / back</span>
                      <textarea
                        value={card.back}
                        maxLength={4000}
                        disabled={saveState === 'saving'}
                        onChange={(event) => { setCards((current) => current.map((item) => item.id === card.id ? { ...item, back: event.target.value } : item)); markDirty(); }}
                        placeholder="Write the answer"
                        className={textareaClass}
                      />
                    </label>
                  </div>
                </article>
              ))}
            </div>
          )}

          {validationMessage && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{validationMessage}</p>}
          {saveState === 'conflict' && saveErrorMessage && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{saveErrorMessage} Leave this set and reopen it to load the latest version.</p>}
          {reviewError && mode === 'edit' && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{reviewError}</p>}
          {isPreview && <p className="text-xs leading-5 text-[var(--ux-muted)]">Saving here only changes this temporary preview. It will not be stored in your account.</p>}

          <footer className="sticky bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 flex items-center gap-2 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] p-2 md:bottom-4">
            <span className={saveState === 'error' || saveState === 'conflict' ? 'pl-1' : 'hidden pl-1 sm:block'}>
              <SaveStatus
                saveState={saveState}
                errorMessage={isPreview ? 'Preview save failed. Your card edits are still here.' : saveErrorMessage}
                onRetry={saveState === 'error' ? () => void handleSave() : undefined}
              />
            </span>
            <span className="flex-1" aria-hidden="true" />
            <button type="button" onClick={handleSave} disabled={saveState === 'saving'} className={secondary}>
              {saveState === 'saving' ? 'Saving…' : isSavedSet ? 'Save changes' : 'Save set'}
            </button>
            <button
              type="button"
              onClick={() => void handleStartReview()}
              disabled={saveState !== 'saved' || Boolean(validateFlashcardSet(title, cards)) || (!isPreview && (!setId || isStartingReview))}
              title={saveState === 'saved' ? undefined : 'Save the set to start a review'}
              className={primary}
            >{isStartingReview ? 'Starting…' : 'Start review'}</button>
          </footer>
        </section>

        {isPreview && <aside className="h-fit space-y-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5">
          <h2 className="text-sm font-semibold text-[var(--ux-ink)]">Try the states</h2>
          <p className="text-xs leading-5 text-[var(--ux-muted)]">This preview can show the save-error recovery without changing real account data.</p>
          <label className="flex min-h-[44px] items-center gap-2 text-sm text-[var(--ux-ink)]">
            <input
              type="checkbox"
              checked={simulateSaveError}
              disabled={saveState === 'saving'}
              onChange={(event) => setSimulateSaveError(event.target.checked)}
              className={`h-4 w-4 accent-[var(--ux-brand)] ${FOCUS}`}
            />
            Make the next save fail
          </label>
          <div className="rounded-2xl bg-[var(--ux-canvas)] p-3 text-xs leading-5 text-[var(--ux-muted)]">
            <p>Review is unlocked after a complete set is saved.</p>
            <p className="mt-1">Review ratings are session-only in this mock.</p>
          </div>
        </aside>}
      </div>
    </section>
  );
}

export function ManualFlashcardPreview({ onBack }: { onBack: () => void }) {
  return <ManualFlashcardFlow onBack={onBack} variant="preview" />;
}
