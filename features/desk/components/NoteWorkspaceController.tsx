'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import {
  getManualFlashcardSet,
  getManualQuizForWorkspace,
  listManualFlashcardSets,
  retryUploadConversion,
} from '../client';
import { ManualFlashcardFlow } from './ManualFlashcardPreview';
import { loadWorkspaceForDesk, resolveWorkspaceTab, type WorkspaceLoadResult } from '../controllerFlows';
import { useNoteAutosave } from '../useNoteAutosave';
import { DeskWorkspace } from './DeskWorkspace';
import { PILL_PRIMARY, PILL_SECONDARY } from '@/components/ds/buttons';
import { NoteStudyTools } from './NoteStudyTools';
import { MarkdownNoteEditor } from './MarkdownNoteEditor';
import { ManualQuizFlow } from './ManualQuizFlow';
import { NoteBackupControls } from './NoteBackupControls';
import { ManualSummaryPanel } from './ManualSummaryPanel';
import { FlashcardDraftPanel } from './FlashcardDraftPanel';
import { LocalImportSection } from '../import/LocalImportSection';
import { useImportService } from '../import/useImportService';
import type { NoteSource, WorkspaceDetail, WorkspaceTab } from '../types';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { deskStorageHref } from '../storage/noteStorage';
import { StudyGenerationPanel } from './StudyGenerationPanel';
import { SourceArtifacts, SourceReference } from './SourceArtifacts';
import { WorkspaceSources } from './WorkspaceSources';
import { RegenerationPanel } from './RegenerationPanel';
import type { ArtifactSource } from '../generation/artifactSource';
import type { StudyKind } from '../generation/model';

interface NoteWorkspaceInnerProps {
  workspace: WorkspaceDetail & { note: NoteSource };
  initialActiveTab: WorkspaceTab;
  onRefreshUpload: () => void;
  onRetryUpload: () => void;
}

function NoteWorkspaceInner({ workspace, initialActiveTab, onRefreshUpload, onRetryUpload }: NoteWorkspaceInnerProps) {
  const { mode, notes, navigate } = useDeskStorage();
  const importService = useImportService(notes);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialActiveTab);
  // A making flow (flashcards, or an AI quiz or summary) opens full width in its own tab instead of the narrow column.
  const [studio,setStudio]=useState<'flashcards'|StudyKind|null>(null);
  const openStudio=(kind:'flashcards'|StudyKind)=>{setStudio(kind);setActiveTab(kind);};

  const { state, dispatch, retry, isDraftRecovered } = useNoteAutosave({
    initialNote: workspace.note,
    saveNote: notes.saveNote,
    onlineTarget: mode === 'local' ? null : undefined,
  });

  // Keep workspace title in sync with edited note title
  const sourceSnapshot:ArtifactSource={workspaceId:workspace.id,noteId:state.note.id,version:state.note.version,title:state.title,text:state.markdown,method:'ai'};
  const currentWorkspace: WorkspaceDetail = {
    ...workspace,
    title: state.title || workspace.title,
  };

  return (
    <div className="flex flex-col h-full w-full">
      {isDraftRecovered && (
        <div
          role="status"
          className="bg-[var(--ux-notes-bg)] border-b border-purple-200 px-4 py-2 text-xs text-[var(--ux-brand)] flex items-center justify-between"
        >
          <span>Unsaved local draft recovered. Edits will autosave automatically.</span>
        </div>
      )}
      <DeskWorkspace
        sources={<WorkspaceSources workspaceId={workspace.id}/>}
        workspace={currentWorkspace}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        backHref={deskStorageHref('/desk', mode)}
        onBack={() => navigate('/desk')}
        aside={<NoteStudyTools
          onGenerate={mode==='local'&&notes.generation?openStudio:undefined}
          onOpenTab={setActiveTab}
          hasQuiz={mode === 'hosted' || Boolean(notes.quizzes)}
          hasSummary={mode === 'local' && Boolean(notes.summaries)}
          onMakeFlashcards={mode === 'local' && notes.flashcards ? () => openStudio('flashcards') : undefined}
          backup={mode === 'local' && workspace.sourceType === 'note' ? <NoteBackupControls bare notes={notes} workspaceId={workspace.id} navigate={navigate} /> : undefined}
        />}
        flashcards={mode==='local'&&notes.flashcards&&studio==='flashcards'?<FlashcardDraftPanel markdown={state.markdown} noteTitle={state.title} flashcards={notes.flashcards} navigate={navigate} workspaceId={workspace.id} drafts={notes.drafts} sourceSnapshot={sourceSnapshot} sourceSaved={state.saveState==='saved'} onClose={()=>setStudio(null)} />:mode==='local'&&notes.generation?<SourceArtifacts store={notes.generation} source={sourceSnapshot} kind="flashcards" onReturn={()=>setActiveTab('note')} onMake={notes.flashcards?()=>openStudio('flashcards'):undefined}/>:undefined}
        summary={mode === 'local' && notes.summaries ? <div>{studio==='summary'&&notes.generation&&<StudyGenerationPanel kind="summary" source={sourceSnapshot} sourceSaved={state.saveState==='saved'} store={notes.generation} onClose={()=>setStudio(null)} onAccepted={(id,kind)=>{setStudio(null);navigate(`/desk/${id}?tab=${kind}`);}}/>}<div hidden={studio==='summary'}>{notes.generation&&<SourceArtifacts store={notes.generation} source={sourceSnapshot} kind="summary"/>}<ManualSummaryPanel storage={notes.summaries} workspaceId={workspace.id} renderRegeneration={notes.regeneration?(summary,back,updated)=><RegenerationPanel target={{kind:'summary',data:summary}} onBack={back} onApplied={async()=>{const latest=await notes.summaries!.getForWorkspace(workspace.id);if(!latest)throw new Error('This summary is no longer available.');updated(latest);}}/>:undefined}/></div></div> : undefined}
        unavailableMessage={mode === 'local' ? 'These study tools are not available on this device yet. Your note stays editable here; existing study tools are in Cloud Library.' : undefined}
        quiz={mode === 'hosted' || notes.quizzes ? <div>{studio==='quiz'&&notes.generation&&<StudyGenerationPanel kind="quiz" source={sourceSnapshot} sourceSaved={state.saveState==='saved'} store={notes.generation} onClose={()=>setStudio(null)} onAccepted={(id,kind)=>{setStudio(null);navigate(`/desk/${id}?tab=${kind}`);}}/>}<div hidden={studio==='quiz'}>{notes.generation&&<SourceArtifacts store={notes.generation} source={sourceSnapshot} kind="quiz"/>}<ManualQuizFlow storage={notes.quizzes} key={workspace.quiz?.id ?? 'new-quiz'} workspaceId={workspace.id} initialQuiz={workspace.quiz} isActive={activeTab === 'quiz'} renderRegeneration={notes.regeneration?(quiz,back,updated)=><RegenerationPanel target={{kind:'quiz',data:quiz}} onBack={back} onApplied={async()=>updated(await notes.quizzes!.getQuiz(quiz.id))}/>:undefined}/></div></div> : undefined}
      >
        <div className="space-y-4">
          {workspace.sourceType === 'upload' && mode === 'local' && notes.imports && importService && (
            <LocalImportSection note={workspace.note} workspaceId={workspace.id} imports={notes.imports} service={importService} onChanged={onRefreshUpload} />
          )}
          {workspace.sourceType === 'upload' && !(mode === 'local' && notes.imports) && (
            <section
              role={workspace.note.conversionStatus === 'failed' ? 'alert' : 'status'}
              aria-live="polite"
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${workspace.note.conversionStatus === 'failed' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)]'}`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {workspace.note.conversionStatus === 'completed' || (!workspace.note.conversionStatus && workspace.note.markdown)
                    ? 'Ready to edit'
                    : workspace.note.conversionStatus === 'failed' ? 'Conversion needs attention' : 'Converting to Markdown'}
                </p>
                <p className="mt-1 break-words text-xs leading-5">
                  {workspace.note.conversionStatus === 'failed'
                    ? workspace.note.conversionMessage ?? 'Omnave could not convert this file. The original is still safe.'
                    : workspace.note.conversionStatus === 'completed'
                      ? 'Edit the Markdown copy below. Your original file remains unchanged.'
                      : 'Your original is saved privately. Conversion uses no AI and no credits.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {workspace.note.id && (
                  <a
                    href={`/api/uploads/${encodeURIComponent(workspace.note.id)}/original`}
                    target="_blank"
                    rel="noreferrer"
                    className={PILL_SECONDARY}
                  >
                    Download original
                  </a>
                )}
                {workspace.note.conversionStatus === 'failed'
                  ? workspace.note.conversionErrorCode === 'needs_ocr' ? null : (
                    <button type="button" onClick={onRetryUpload} className={PILL_PRIMARY}>
                      Retry conversion
                    </button>
                  ) : workspace.note.conversionStatus !== 'completed' ? (
                  <button type="button" onClick={onRefreshUpload} className={PILL_SECONDARY}>
                    Check status
                  </button>
                ) : null}
              </div>
            </section>
          )}
          {workspace.sourceType !== 'upload' || workspace.note.conversionStatus === 'completed' || (!workspace.note.conversionStatus && Boolean(workspace.note.markdown)) ? (
            <>
              <MarkdownNoteEditor state={state} dispatch={dispatch} onRetrySave={retry} savedLabel={mode === 'local' ? 'Saved on this device' : undefined} />
            </>
          ) : (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] p-8 text-center" aria-busy={workspace.note.conversionStatus !== 'failed'}>
              <Loader2 className={`h-7 w-7 text-[var(--ux-brand)] ${workspace.note.conversionStatus === 'failed' ? 'hidden' : 'animate-spin motion-reduce:animate-none'}`} aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--ux-ink)]">{workspace.note.conversionStatus === 'failed' ? 'The original file is safe' : 'Preparing your editable copy'}</h2>
              <p className="max-w-md text-sm leading-6 text-[var(--ux-muted)]">
                {workspace.note.conversionErrorCode === 'needs_ocr'
                  ? 'This looks like a scanned document. OCR is not available yet, so upload a text-based version to edit it here.'
                  : workspace.note.conversionStatus === 'failed'
                    ? 'You can download the original above or retry the conversion.'
                    : 'This usually takes a short time. You can leave this page; the original and workspace are already saved.'}
              </p>
            </div>
          )}
        </div>
      </DeskWorkspace>
    </div>
  );
}

function FlashcardWorkspaceInner({ workspace }: { workspace: WorkspaceDetail & { flashcardSet: NonNullable<WorkspaceDetail['flashcardSet']> } }) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('flashcards');
  const [title, setTitle] = useState(workspace.flashcardSet.title);
  // Attached sources only matter while editing; a review stays focused on the cards.
  const [mode, setMode] = useState<string>('edit');
  const { notes } = useDeskStorage();
  const currentWorkspace = { ...workspace, title };
  const editor=<ManualFlashcardFlow key={workspace.flashcardSet.id} variant="account" storage={notes.flashcards} initialSet={workspace.flashcardSet} onTitleSaved={setTitle} onModeChange={setMode} renderRegeneration={notes.regeneration?(set,back,updated)=><RegenerationPanel target={{kind:'flashcards',data:set}} onBack={back} onApplied={async()=>updated(await notes.flashcards!.getSet(set.id))}/>:undefined}/>;
  return (
    <DeskWorkspace
      sources={mode==='edit'?<WorkspaceSources workspaceId={workspace.id}/>:undefined}
      workspace={currentWorkspace}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      flashcards={workspace.flashcardSet.source?<SourceReference source={workspace.flashcardSet.source}>{editor}</SourceReference>:editor}
    />
  );
}

function QuizWorkspaceInner({ workspace }: { workspace: WorkspaceDetail & { quiz: NonNullable<WorkspaceDetail['quiz']> } }) {
  const [title, setTitle] = useState(workspace.quiz.title);
  // Attached sources only matter while editing; an attempt stays focused on the questions.
  const [mode, setMode] = useState<string>('edit');
  const { notes } = useDeskStorage();
  const editor=<ManualQuizFlow storage={notes.quizzes} key={workspace.quiz.id} workspaceId={workspace.id} initialQuiz={workspace.quiz} onTitleSaved={setTitle} onModeChange={setMode} renderRegeneration={notes.regeneration?(quiz,back,updated)=><RegenerationPanel target={{kind:'quiz',data:quiz}} onBack={back} onApplied={async()=>updated(await notes.quizzes!.getQuiz(quiz.id))}/>:undefined}/>;
  return (
    <DeskWorkspace
      sources={mode==='edit'?<WorkspaceSources workspaceId={workspace.id}/>:undefined}
      workspace={{ ...workspace, title, lastOpenedTab: 'quiz' }}
      activeTab="quiz"
      onTabChange={() => {}}
      quiz={workspace.quiz.source?<SourceReference source={workspace.quiz.source}>{editor}</SourceReference>:editor}
    />
  );
}

interface NoteWorkspaceControllerProps {
  workspaceId: string;
  requestedTab?: string | null;
  initialWorkspace?: WorkspaceDetail | null;
}

export function NoteWorkspaceController({
  workspaceId,
  requestedTab = null,
  initialWorkspace = null,
}: NoteWorkspaceControllerProps) {
  const { mode, notes, navigate } = useDeskStorage();
  const backHref = deskStorageHref('/desk', mode);
  const [workspace, setWorkspace] = useState<WorkspaceDetail | null>(
    mode === 'hosted' ? initialWorkspace : null,
  );
  const [isLoading, setIsLoading] = useState(mode === 'local' || !initialWorkspace);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyLoadResult = useCallback((result: WorkspaceLoadResult) => {
    if (result.status === 'ready') {
      setWorkspace(result.workspace);
      setNotFound(false);
      setError(null);
      return;
    }

    setWorkspace(null);
    setNotFound(result.status === 'not-found');
    setError(result.status === 'error' ? result.message : null);
  }, []);

  const load = useCallback(() => loadWorkspaceForDesk(
    workspaceId, notes.getWorkspace,
    notes.flashcards ? notes.flashcards.listSets : mode === 'hosted' ? listManualFlashcardSets : undefined,
    notes.flashcards ? notes.flashcards.getSet : mode === 'hosted' ? getManualFlashcardSet : undefined,
    notes.quizzes ? notes.quizzes.getQuizForWorkspace : mode === 'hosted' ? getManualQuizForWorkspace : undefined,
  ), [workspaceId, notes, mode]);

  const fetchWorkspace = useCallback(async () => {
    setIsLoading(true);
    setNotFound(false);
    setError(null);

    const result = await load();
    applyLoadResult(result);
    setIsLoading(false);
  }, [applyLoadResult, load]);

  const refreshUploadStatus = useCallback(async () => {
    const latest = await notes.getWorkspace(workspaceId);
    setWorkspace(latest);
    setError(null);
  }, [workspaceId, notes]);

  const retryUpload = useCallback(async () => {
    const sourceId = workspace?.note?.id;
    if (mode !== 'hosted' || !sourceId) return;
    try {
      await retryUploadConversion(sourceId);
      await refreshUploadStatus();
    } catch (retryError: unknown) {
      setError(retryError instanceof Error ? retryError.message : 'Could not retry conversion.');
    }
  }, [refreshUploadStatus, workspace?.note?.id, mode]);

  const importService = useImportService(notes);
  useEffect(() => {
    if (!importService || workspace?.sourceType !== 'upload') return;
    return importService.subscribe((changedId) => {
      if (changedId === workspaceId) void notes.getWorkspace(workspaceId).then(setWorkspace).catch(() => {});
    });
  }, [importService, workspaceId, workspace?.sourceType, notes]);

  useEffect(() => {
    if (mode !== 'hosted' || workspace?.sourceType !== 'upload' || !['pending', 'processing'].includes(workspace.note?.conversionStatus ?? '')) return;
    let active = true;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > 60) {
        clearInterval(timer);
        return;
      }
      void notes.getWorkspace(workspaceId)
        .then((latest) => { if (active) setWorkspace(latest); })
        .catch(() => {});
    }, 1500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [workspaceId, workspace?.sourceType, workspace?.note?.conversionStatus, notes, mode]);

  useEffect(() => {
    if (mode === 'hosted' && initialWorkspace && initialWorkspace.id === workspaceId) {
      return;
    }

    let isCancelled = false;

    async function open() {
      const result = await load();
      if (!isCancelled) {
        applyLoadResult(result);
        setIsLoading(false);
      }
    }

    void open();

    return () => {
      isCancelled = true;
    };
  }, [applyLoadResult, workspaceId, initialWorkspace, load, mode]);

  if (isLoading) {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 py-24 flex flex-col items-center justify-center text-[var(--ux-muted)] gap-3 min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--ux-brand)] motion-reduce:animate-none" aria-hidden="true" />
        <span className="text-sm">Loading workspace...</span>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[var(--ux-canvas)] text-[var(--ux-muted)] flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[var(--ux-ink)]">
            Workspace not found
          </h2>
          <p className="text-sm text-[var(--ux-muted)]">
            {mode === 'local' ? 'This note is not saved in this browser. Your cloud workspaces are in Cloud Library.' : 'The requested workspace does not exist or you do not have permission to access it.'}
          </p>
        </div>
        <div className="pt-2">
          <Link
            href={backHref}
            onNavigate={event => { event.preventDefault(); navigate('/desk'); }}
            className={PILL_PRIMARY}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to Study Desk</span>
          </Link>
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[var(--ux-ink)]">
            Error loading workspace
          </h2>
          <p className="text-sm text-[var(--ux-muted)]">
            {error ?? 'Something went wrong while loading this workspace.'}
          </p>
        </div>
        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void fetchWorkspace()}
            className={PILL_PRIMARY}
          >
            Retry
          </button>
          <Link
            href={backHref}
            onNavigate={event => { event.preventDefault(); navigate('/desk'); }}
            className={PILL_SECONDARY}
          >
            Back to Desk
          </Link>
        </div>
      </div>
    );
  }

  if (!workspace.note && workspace.flashcardSet) {
    return <FlashcardWorkspaceInner key={workspace.id} workspace={workspace as WorkspaceDetail & { flashcardSet: NonNullable<WorkspaceDetail['flashcardSet']> }} />;
  }

  if (!workspace.note && workspace.quiz) {
    return <QuizWorkspaceInner key={workspace.id} workspace={workspace as WorkspaceDetail & { quiz: NonNullable<WorkspaceDetail['quiz']> }} />;
  }

  if (!workspace.note) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[var(--ux-canvas)] text-[var(--ux-muted)] flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[var(--ux-ink)]">
            Note source not found
          </h2>
          <p className="text-sm text-[var(--ux-muted)]">
            This study workspace does not currently have an editable note source.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href={backHref}
            onNavigate={event => { event.preventDefault(); navigate('/desk'); }}
            className={PILL_PRIMARY}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to Study Desk</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <NoteWorkspaceInner
      key={`${workspace.id}-${workspace.note.conversionStatus ?? 'note'}`}
      workspace={workspace as WorkspaceDetail & { note: NoteSource }}
      initialActiveTab={resolveWorkspaceTab(requestedTab, workspace.lastOpenedTab)}
      onRefreshUpload={() => { void refreshUploadStatus().catch(() => setError('Could not refresh conversion status.')); }}
      onRetryUpload={() => { void retryUpload(); }}
    />
  );
}
