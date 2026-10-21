'use client';

import React, { useState } from 'react';
import { DeskLanding } from '@/features/desk/components/DeskLanding';
import { DeskWorkspace } from '@/features/desk/components/DeskWorkspace';
import { MarkdownNoteEditor } from '@/features/desk/components/MarkdownNoteEditor';
import { createDeskEditorState, deskEditorReducer } from '@/features/desk/model';
import type { NoteSource, SaveState, WorkspaceDetail, WorkspaceSummary, WorkspaceTab } from '@/features/desk/types';

const MOCK_RECENT_WORKSPACES: WorkspaceSummary[] = [
  {
    id: 'ws-bio-101',
    title: 'Cellular Respiration & Krebs Cycle Notes',
    updatedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    lastOpenedTab: 'note',
    sourceType: 'note',
  },
  {
    id: 'ws-chem-201',
    title: 'Organic Chemistry II - Reaction Mechanisms.pdf',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    lastOpenedTab: 'summary',
    sourceType: 'upload',
  },
  {
    id: 'ws-cs-350',
    title: 'Distributed Systems Consensus Algorithms',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    lastOpenedTab: 'flashcards',
    sourceType: 'note',
  },
  {
    id: 'ws-phys-102',
    title: 'Electromagnetism & Gauss Law Practice',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    lastOpenedTab: 'quiz',
    sourceType: 'note',
  },
  {
    id: 'ws-calc-201',
    title: 'Multivariable Calculus - Stokes Theorem',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    lastOpenedTab: 'tutor',
    sourceType: 'note',
  },
];

const INITIAL_NOTE_DATA: NoteSource = {
  id: 'preview-note-1',
  workspaceId: 'ws-bio-101',
  title: 'Cellular Respiration & Glycolysis Overview',
  markdown: `# Cellular Respiration Overview

Cellular respiration is the process through which cells convert nutrients into adenosine triphosphate (**ATP**), releasing waste products.

## Stages of Cellular Respiration

1. **Glycolysis** - Occurs in the cytoplasm; converts glucose into pyruvate.
2. **Citric Acid Cycle (Krebs Cycle)** - Occurs in the mitochondrial matrix.
3. **Oxidative Phosphorylation** - Driven by the electron transport chain.

### Key Equations & Constants

The overall balanced chemical equation is:
\`C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + ~30-32 ATP\`

### Important Concepts

- *Aerobic respiration* requires oxygen.
- *Anaerobic respiration* occurs in the absence of oxygen.
- Yields a net of \`2 ATP\` directly from glycolysis alone.
`,
  version: 3,
  updatedAt: new Date().toISOString(),
};

const MOCK_WORKSPACE_DETAIL: WorkspaceDetail = {
  ...MOCK_RECENT_WORKSPACES[0],
  note: INITIAL_NOTE_DATA,
};

export function DeskPreviewClient() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('note');
  const [editorState, setEditorState] = useState(() => createDeskEditorState(INITIAL_NOTE_DATA));
  const [creatingNote, setCreatingNote] = useState(false);
  const [activeViewSection, setActiveViewSection] = useState<'all' | 'landing' | 'workspace' | 'states'>('all');

  const handleSimulateSaveState = (targetState: SaveState) => {
    setEditorState((prev) => ({
      ...prev,
      saveState: targetState,
      errorMessage: targetState === 'error' ? 'Connection timeout after 10s' : null,
    }));
  };

  const handleCreateNoteDemo = () => {
    setCreatingNote(true);
    setTimeout(() => {
      setCreatingNote(false);
      setActiveTab('note');
      setActiveViewSection('workspace');
    }, 700);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 pb-24">
      {/* Dev Header & Controls */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200 px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-purple-100 text-[#6949a8]">
                Dev Only
              </span>
              <h1 className="text-base font-bold text-neutral-900">
                Study Desk Component Checkpoint Preview
              </h1>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              Verify desktop and mobile responsive layouts, touch targets, and all editor save states.
            </p>
          </div>

          {/* Quick Section Jump with 44x44px touch targets */}
          <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-neutral-100 rounded-xl">
            {(['all', 'landing', 'workspace', 'states'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveViewSection(sec)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${
                  activeViewSection === sec
                    ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {sec === 'states' ? 'Save States' : sec}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-16">
        {/* SECTION 1: DeskLanding */}
        {(activeViewSection === 'all' || activeViewSection === 'landing') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest">
                Component 1: DeskLanding
              </span>
              <span className="text-xs text-neutral-500">
                {MOCK_RECENT_WORKSPACES.length} realistic recent items loaded
              </span>
            </div>
            <DeskLanding
              recent={MOCK_RECENT_WORKSPACES}
              onCreateNote={handleCreateNoteDemo}
              creating={creatingNote}
            />
          </section>
        )}

        {/* SECTION 2: DeskWorkspace */}
        {(activeViewSection === 'all' || activeViewSection === 'workspace') && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-neutral-200">
              <div>
                <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest">
                  Component 2: DeskWorkspace Frame
                </span>
                <p className="text-xs text-neutral-500">
                  Switch tabs to inspect the Note editor and honest uncreated states for Summary, Flashcards, Quiz, and Tutor.
                </p>
              </div>

              {/* State simulator pills */}
              <div className="flex items-center gap-1 overflow-x-auto p-1 bg-neutral-100 rounded-lg">
                <span className="text-[11px] text-neutral-500 px-2 font-medium">Simulate:</span>
                {(['saved', 'dirty', 'saving', 'offline', 'conflict', 'error'] as SaveState[]).map((stateKey) => (
                  <button
                    key={stateKey}
                    type="button"
                    onClick={() => handleSimulateSaveState(stateKey)}
                    className={`px-2 py-1 text-[11px] rounded-md capitalize font-medium transition-colors min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${
                      editorState.saveState === stateKey
                        ? 'bg-[#6949a8] text-white shadow-xs'
                        : 'bg-white text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    {stateKey}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-[580px] bg-neutral-50/50 p-3 sm:p-6 rounded-3xl border border-neutral-200">
              <DeskWorkspace
                workspace={MOCK_WORKSPACE_DETAIL}
                activeTab={activeTab}
                onTabChange={setActiveTab}
              >
                <MarkdownNoteEditor
                  state={editorState}
                  dispatch={(event) => setEditorState((prev) => deskEditorReducer(prev, event))}
                  onRetrySave={() => handleSimulateSaveState('saved')}
                />
              </DeskWorkspace>
            </div>
          </section>
        )}

        {/* SECTION 3: Save States Gallery */}
        {(activeViewSection === 'all' || activeViewSection === 'states') && (
          <section className="space-y-6">
            <div className="pb-2 border-b border-neutral-200">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest">
                Component 3: Save States Gallery
              </span>
              <p className="text-xs text-neutral-500">
                Direct visual comparison of MarkdownNoteEditor in each of the 6 canonical states.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(
                [
                  { state: 'saved', title: 'State 1: Saved' },
                  { state: 'dirty', title: 'State 2: Dirty (Unsaved Changes)' },
                  { state: 'saving', title: 'State 3: Saving...' },
                  { state: 'offline', title: 'State 4: Offline (Draft Cached)' },
                  { state: 'conflict', title: 'State 5: Version Conflict' },
                  { state: 'error', title: 'State 6: Save Error & Retry' },
                ] as const
              ).map(({ state: sKey, title }) => {
                const sampleState = {
                  ...editorState,
                  saveState: sKey as SaveState,
                  errorMessage: sKey === 'error' ? 'Network timeout' : null,
                };
                return (
                  <div key={sKey} className="space-y-2 p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                    <span className="text-xs font-semibold text-neutral-700">{title}</span>
                    <div className="h-[280px]">
                      <MarkdownNoteEditor
                        state={sampleState}
                        dispatch={() => {}}
                        onRetrySave={() => handleSimulateSaveState('saved')}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
