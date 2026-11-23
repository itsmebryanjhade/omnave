'use client';

import React, { useState, useEffect, useRef } from 'react';
import { DeskLanding } from './DeskLanding';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import type { WorkspaceSummary } from '../types';
import { createNoteOnce } from '../controllerFlows';
import { ManualFlashcardFlow } from './ManualFlashcardPreview';
import { ManualQuizFlow } from './ManualQuizFlow';
import { UploadMaterialPreview } from './UploadMaterialPreview';
import { NoteBackupControls } from './NoteBackupControls';
import { HomeStats } from './HomeStats';
import type { ActivityRecord } from '../storage/localActivity';
import { libraryTotals, reviewCandidate, type LibraryTotals, type ReviewCandidate } from '../homeModel';
import { useImportService } from '../import/useImportService';
import { readLocalStudyProfile, type StudyProfile } from '@/lib/studyProfile';
import { AlertCircle, Loader2 } from 'lucide-react';
import { NEW_EVENT, newIntent, type NewIntent } from '@/lib/navigation/appNavigation';

export function DeskLandingController() {
  const { mode, notes, navigate } = useDeskStorage();
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingFlashcards, setIsCreatingFlashcards] = useState(false);
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [isPreviewingUpload, setIsPreviewingUpload] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<ActivityRecord[] | null>(null);
  const [review, setReview] = useState<ReviewCandidate | null>(null);
  const [totals, setTotals] = useState<LibraryTotals | null>(null);
  // Workspace setup saved on this device (name, subjects, daily goal); read after mount because it lives in the browser.
  const [profile, setProfile] = useState<StudyProfile | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after mount
  useEffect(() => { setProfile(readLocalStudyProfile()); }, []);
  const creationLock = useRef(false);
  const importInput = useRef<HTMLInputElement>(null);
  const importService = useImportService(notes);

  useEffect(() => {
    let isCancelled = false;

    async function load(showLoading = true) {
      if (showLoading) setIsLoading(true);
      setError(null);
      try {
        const recent = await notes.listRecentWorkspaces();
        // Study records and the review set are extras: a failure here must not hide the notes themselves.
        const [activity, entries] = await Promise.all([
          notes.activity?.load().catch(() => null) ?? null,
          notes.library?.load().catch(() => null) ?? null,
        ]);
        if (!isCancelled) {
          setWorkspaces(recent);
          setRecords(notes.activity ? activity : null);
          setReview(entries ? reviewCandidate(entries) : null);
          setTotals(entries ? libraryTotals(entries) : null);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          const message =
            err instanceof Error ? err.message : 'Failed to load recent workspaces';
          setError(message);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();
    const refresh = () => { if (mode === 'local') void load(false); };
    window.addEventListener('focus', refresh);

    return () => {
      isCancelled = true;
      window.removeEventListener('focus', refresh);
    };
  }, [notes, mode]);

  const handleCreateNote = async (title?: string) => {
    setIsCreating(true);
    setError(null);

    try {
      await createNoteOnce(creationLock, () => notes.createNoteWorkspace(title ? { title } : undefined), navigate);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to create workspace';
      setError(message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file || !importService) return;
    setError(null);
    try {
      const { workspaceId } = await importService.start(file);
      navigate(`/desk/${workspaceId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not import this file.');
    } finally {
      if (importInput.current) importInput.current.value = '';
    }
  };

  // Latest handlers for the New menu, kept in a ref so the listeners below are added once.
  const startNew = useRef<(intent: NewIntent) => void>(() => {});
  useEffect(() => {
    startNew.current = (intent) => {
      setIsCreatingFlashcards(false);
      setIsCreatingQuiz(false);
      setIsPreviewingUpload(false);
      if (intent === 'note') void handleCreateNote();
      else if (intent === 'flashcards' && (mode === 'hosted' || notes.flashcards)) setIsCreatingFlashcards(true);
      else if (intent === 'quiz' && (mode === 'hosted' || notes.quizzes)) setIsCreatingQuiz(true);
      else if (intent === 'import') {
        if (mode === 'hosted') setIsPreviewingUpload(true);
        // The picker needs the click's user activation, which still holds a moment after this re-render.
        else if (importService) window.setTimeout(() => importInput.current?.click(), 0);
      }
    };
  });

  useEffect(() => {
    const onNew = (event: Event) => startNew.current((event as CustomEvent<NewIntent>).detail);
    window.addEventListener(NEW_EVENT, onNew);
    return () => window.removeEventListener(NEW_EVENT, onNew);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const intent = newIntent(window.location.search);
    if (!intent) return;
    window.history.replaceState(null, '', window.location.pathname); // a reload must not start it twice
    startNew.current(intent);
  }, [isLoading]);

  if (isLoading) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center min-h-[50vh] text-[var(--ux-muted)] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--ux-brand)] motion-reduce:animate-none" aria-hidden="true" />
        <span className="text-sm">Loading Study Desk...</span>
      </div>
    );
  }

  if ((mode === 'hosted' || notes.flashcards) && isCreatingFlashcards) {
    return (
      <ManualFlashcardFlow
        variant="account"
        storage={notes.flashcards}
        onBack={() => setIsCreatingFlashcards(false)}
        onWorkspaceCreated={(workspaceId) => navigate(`/desk/${workspaceId}`)}
      />
    );
  }

  if ((mode === 'hosted' || notes.quizzes) && isCreatingQuiz) {
    return <ManualQuizFlow storage={notes.quizzes} onBack={() => setIsCreatingQuiz(false)} onWorkspaceCreated={(workspaceId) => navigate(`/desk/${workspaceId}`)} />;
  }

  if (mode === 'hosted' && isPreviewingUpload) {
    return <UploadMaterialPreview
      onBack={() => setIsPreviewingUpload(false)}
      onWorkspaceCreated={(workspaceId) => navigate(`/desk/${workspaceId}`)}
    />;
  }

  return (
    <div className="w-full">
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      <DeskLanding
        recent={workspaces}
        storageMode={mode}
        stats={<HomeStats mode={mode} records={records} totals={totals} review={review} onNavigate={navigate} dailyGoal={profile?.dailyGoal ?? null} />}
        profile={profile}
        onOpenWorkspace={id => navigate(`/desk/${id}`)}
        onOpenLibrary={() => navigate('/desk/library')}
        onCreateNote={handleCreateNote}
        onUploadMaterial={mode === 'hosted' ? () => setIsPreviewingUpload(true) : importService ? () => importInput.current?.click() : undefined}
        onCreateFlashcardSet={mode === 'hosted' || notes.flashcards ? () => setIsCreatingFlashcards(true) : undefined}
        onCreateQuiz={mode === 'hosted' || notes.quizzes ? () => setIsCreatingQuiz(true) : undefined}
        creating={isCreating}
      />
      <input ref={importInput} type="file" accept=".pdf,.docx,.pptx,.md,.txt" className="sr-only" tabIndex={-1} aria-label="Choose a document to import" onChange={(event) => void handleImport(event.target.files?.[0])} />
      <div className="w-full pb-8 pt-6">
        <NoteBackupControls notes={notes} navigate={navigate} />
      </div>
    </div>
  );
}
