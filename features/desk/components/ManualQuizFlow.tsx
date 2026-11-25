'use client';

import React, { useEffect, useId, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { PILL_SECONDARY } from '@/components/ds/buttons';
import { ManualQuizAttempt } from './ManualQuizAttempt';
import { ManualQuizEditor } from './ManualQuizEditor';
import { validateManualQuiz, type ManualQuiz, type SavedManualQuiz } from '../quizzes/model';
import { hostedQuizStorage, type QuizStorage } from '../storage/quizStorage';
import { PanelSkeleton } from '@/components/ds/skeleton';

interface ManualQuizFlowProps {
  renderRegeneration?: (quiz:SavedManualQuiz,onBack:()=>void,onUpdated:(quiz:SavedManualQuiz)=>void)=>React.ReactNode;
  /** Tells the page whether the quiz is being edited, attempted or regenerated. */
  onModeChange?: (mode: 'edit' | 'attempt' | 'regenerate') => void;
  onBack?: () => void;
  backLabel?: string;
  workspaceId?: string;
  initialQuiz?: SavedManualQuiz | null;
  isActive?: boolean;
  onWorkspaceCreated?: (workspaceId: string) => void;
  onTitleSaved?: (title: string) => void;
  /** Defaults to the account API; the local Library passes its own store. */
  storage?: QuizStorage;
}

function createQuiz(idPrefix: string): ManualQuiz {
  return {
    id: `${idPrefix}-quiz`,
    title: '',
    questions: [{
      id: `${idPrefix}-question-1`,
      type: 'multiple-choice',
      prompt: '',
      options: ['', ''],
      correctAnswer: '',
      explanation: '',
      difficulty: 'moderate',
    }],
  };
}

export function ManualQuizFlow({ onBack, backLabel = 'Back to Study Desk', workspaceId, initialQuiz, isActive = true, onWorkspaceCreated, onTitleSaved, storage = hostedQuizStorage, renderRegeneration, onModeChange }: ManualQuizFlowProps) {
  const idPrefix = useId().replace(/:/g, '');
  const [quiz, setQuiz] = useState<ManualQuiz>(() => initialQuiz ?? createQuiz(idPrefix));
  const [savedQuiz, setSavedQuiz] = useState<SavedManualQuiz | null>(initialQuiz ?? null);
  const [isSaved, setIsSaved] = useState(Boolean(initialQuiz));
  const [hasLoaded, setHasLoaded] = useState(initialQuiz !== undefined);
  const [isLoading, setIsLoading] = useState(Boolean(workspaceId && initialQuiz === undefined));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasConflict, setHasConflict] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<'edit' | 'attempt' | 'regenerate'>('edit');
  useEffect(() => { onModeChange?.(mode); }, [mode, onModeChange]);
  const [attemptCount, setAttemptCount] = useState<number | null>(null);

  useEffect(() => {
    if (!workspaceId || !isActive || hasLoaded) return;
    let cancelled = false;
    void storage.getQuizForWorkspace(workspaceId)
      .then((loadedQuiz) => {
        if (cancelled) return;
        if (loadedQuiz) {
          setQuiz(loadedQuiz);
          setSavedQuiz(loadedQuiz);
          setIsSaved(true);
        }
        setHasLoaded(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load the saved quiz.');
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [workspaceId, isActive, hasLoaded, storage]);

  useEffect(() => {
    if (!savedQuiz || !storage.countAttempts) return;
    let cancelled = false;
    void storage.countAttempts(savedQuiz.id).then((count) => { if (!cancelled) setAttemptCount(count); }).catch(() => {});
    return () => { cancelled = true; };
  }, [savedQuiz, storage]);

  const handleChange = (nextQuiz: ManualQuiz) => {
    setQuiz(nextQuiz);
    setIsSaved(false);
    setValidationMessage(null);
  };

  const handleSave = async () => {
    const problem = validateManualQuiz(quiz);
    if (problem) {
      setValidationMessage(problem);
      setIsSaved(false);
      return;
    }
    setIsSaving(true);
    setValidationMessage(null);
    try {
      let persisted: SavedManualQuiz;
      if (savedQuiz) {
        persisted = await storage.saveQuiz(savedQuiz.id, {
          ...quiz,
          expectedVersion: savedQuiz.version,
        });
      } else {
        const toPersist = {
          ...quiz,
          id: globalThis.crypto.randomUUID(),
          questions: quiz.questions.map((question) => ({ ...question, id: globalThis.crypto.randomUUID() })),
        };
        const result = await storage.createQuiz({ ...toPersist, workspaceId });
        persisted = result.quiz;
        onWorkspaceCreated?.(result.workspace.id);
      }
      setQuiz(persisted);
      setSavedQuiz(persisted);
      setIsSaved(true);
      setHasConflict(false);
      onTitleSaved?.(persisted.title);
    } catch (error: unknown) {
      const offline = storage.kind === 'hosted' && typeof navigator !== 'undefined' && !navigator.onLine;
      setHasConflict(typeof error === 'object' && error !== null && 'status' in error && error.status === 409 && Boolean(savedQuiz));
      setValidationMessage(offline
        ? 'You are offline. Your quiz edits are still here; reconnect and save again.'
        : error instanceof Error ? error.message : 'Unable to save your quiz. Please try again.');
      setIsSaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReload = async () => {
    if (!savedQuiz) return;
    setIsSaving(true);
    setValidationMessage(null);
    try {
      const latest = await storage.getQuiz(savedQuiz.id);
      setQuiz(latest);
      setSavedQuiz(latest);
      setIsSaved(true);
      setHasConflict(false);
      onTitleSaved?.(latest.title);
    } catch (error: unknown) {
      setValidationMessage(error instanceof Error ? error.message : 'Unable to reload the saved quiz.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <PanelSkeleton label="Loading your quiz…" tint="bg-[var(--ux-quiz-bg)]" />;
  if (loadError) return (
    <div className="w-full space-y-3 py-8" role="alert">
      <p className="text-sm text-rose-800">{loadError}</p>
      <button type="button" onClick={() => { setLoadError(null); setIsLoading(true); setHasLoaded(false); }} className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--ux-border)] px-4 py-2 text-sm font-medium text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">Retry loading quiz</button>
    </div>
  );

  if(mode==='regenerate'&&savedQuiz&&renderRegeneration)return <>{renderRegeneration(savedQuiz,()=>setMode('edit'),updated=>{setQuiz(updated);setSavedQuiz(updated);setIsSaved(true);setMode('edit');})}</>;
  return (
    <div className="w-full">
      {onBack && (
        <div className="w-full">
          <button type="button" onClick={onBack} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {backLabel}
          </button>
        </div>
      )}
      {mode === 'edit' ? (
        <ManualQuizEditor
          headerAction={savedQuiz&&renderRegeneration?<button type="button" className={`${PILL_SECONDARY} min-h-[36px] border-transparent px-3 text-xs`} disabled={!isSaved||isSaving} onClick={()=>setMode('regenerate')}>Regenerate selected content</button>:undefined}
          quiz={quiz}
          isSaved={isSaved}
          isSaving={isSaving}
          saveLabel={savedQuiz ? 'Save changes' : 'Save quiz'}
          hasConflict={hasConflict}
          savedLabel={storage.kind === 'local' ? 'Saved on this device' : undefined}
          validationMessage={validationMessage}
          onChange={handleChange}
          onSave={handleSave}
          onReload={handleReload}
          onStart={() => setMode('attempt')}
          attemptCount={attemptCount}
        />
      ) : (
        <ManualQuizAttempt
          quiz={quiz}
          onEdit={() => setMode('edit')}
          onRecord={storage.recordAttempt && savedQuiz ? async (details) => {
            await storage.recordAttempt!({ quizId: savedQuiz.id, ...details });
            setAttemptCount((count) => (count ?? 0) + 1);
          } : undefined}
        />
      )}
    </div>
  );
}
