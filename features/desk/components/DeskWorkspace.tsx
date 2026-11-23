'use client';

import React from 'react';
import Link from 'next/link';
import {
  FileText,
  AlignLeft,
  Layers,
  HelpCircle,
  MessageSquare,
  ChevronLeft,
} from 'lucide-react';
import { PILL_SECONDARY } from '@/components/ds/buttons';
import type { WorkspaceDetail, WorkspaceSummary, WorkspaceTab } from '../types';

interface DeskWorkspaceProps {
  workspace: WorkspaceSummary | WorkspaceDetail;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  children?: React.ReactNode;
  flashcards?: React.ReactNode;
  quiz?: React.ReactNode;
  summary?: React.ReactNode;
  sources?: React.ReactNode;
  /** The study tools column; shown beside the note on the Note tab only. */
  aside?: React.ReactNode;
  showBackLink?: boolean;
  className?: string;
  backHref?: string;
  onBack?: () => void;
  unavailableMessage?: string;
}

// The 'tutor' tab exists in the data model but has no feature behind it, so it is not offered.
const HIDDEN_TABS: readonly WorkspaceTab[] = ['tutor'];

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';

export function DeskWorkspace({
  workspace,
  activeTab,
  onTabChange,
  children,
  flashcards,
  quiz,
  summary,
  sources,
  aside,
  showBackLink = true,
  className = '',
  backHref = '/desk',
  onBack,
  unavailableMessage,
}: DeskWorkspaceProps) {
  const hasQuizOnly = workspace.sourceType === null && !flashcards && Boolean('quiz' in workspace && workspace.quiz);
  const noteLabel = hasQuizOnly ? 'Quiz' : workspace.sourceType === 'upload' ? 'Source' : workspace.sourceType === null && flashcards ? 'Flashcards' : 'Note';

  const allTabs: { key: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    { key: 'note', label: noteLabel, icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
    { key: 'summary', label: 'Summary', icon: <AlignLeft className="w-4 h-4" aria-hidden="true" /> },
    { key: 'flashcards', label: 'Flashcards', icon: <Layers className="w-4 h-4" aria-hidden="true" /> },
    { key: 'quiz', label: 'Quiz', icon: <HelpCircle className="w-4 h-4" aria-hidden="true" /> },
    { key: 'tutor', label: 'Tutor', icon: <MessageSquare className="w-4 h-4" aria-hidden="true" /> },
  ];
  const offered = allTabs.filter(({ key }) => !HIDDEN_TABS.includes(key));
  const tabs = workspace.sourceType === null && flashcards ? offered.filter(({ key }) => key === 'flashcards') : hasQuizOnly ? offered.filter(({ key }) => key === 'quiz') : offered;
  const showAside = activeTab === 'note' && Boolean(aside);

  return (
    <div className={`flex w-full flex-col gap-4 text-[var(--ux-ink)] ${className}`}>
      <div className="flex items-center gap-3">
        {showBackLink && (
          <Link
            href={backHref}
            onNavigate={onBack ? event => { event.preventDefault(); onBack(); } : undefined}
            className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] hover:bg-[var(--ux-canvas)] ${FOCUS}`}
            aria-label="Back to Desk"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
        )}
        <div className="min-w-0">
          <p className="m-0 truncate text-xs text-[var(--ux-muted)]">Library · {noteLabel}</p>
          <h1 className="m-0 truncate text-lg font-semibold">{workspace.title || 'Untitled workspace'}</h1>
        </div>
      </div>

      {sources}

      {/* Tab strip: 44 px targets, one row on phones. A single-tool workspace has nothing to switch between. */}
      {tabs.length > 1 && <nav
        role="tablist"
        aria-label="Study tool tabs"
        className="flex w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] p-1 sm:w-max sm:max-w-full"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              aria-controls={`workspace-tabpanel-${tab.key}`}
              id={`workspace-tab-${tab.key}`}
              onClick={() => onTabChange(tab.key)}
              className={`inline-flex min-h-[44px] min-w-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm sm:flex-none sm:px-5 ${FOCUS} ${
                isActive
                  ? 'bg-[var(--ux-brand)] font-semibold text-white'
                  : 'font-medium text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>}

      <div className={showAside ? 'flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(320px,22vw,400px)] lg:items-start' : ''}>
        {/* Tab Panel Content Slot */}
        <div
          role="tabpanel"
          id={`workspace-tabpanel-${activeTab}`}
          aria-labelledby={tabs.length > 1 ? `workspace-tab-${activeTab}` : undefined}
          aria-label={tabs.length > 1 ? undefined : noteLabel}
          className="min-h-0 min-w-0 flex-1"
        >
          {quiz && <div hidden={activeTab !== 'quiz'} className="h-full min-h-0">{quiz}</div>}
          {activeTab === 'quiz' && quiz ? null : activeTab === 'note' ? children : activeTab === 'flashcards' && flashcards ? flashcards : activeTab === 'summary' && summary ? summary : (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center space-y-3 rounded-3xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ux-canvas)] text-[var(--ux-muted)]">
                {activeTab === 'summary' && <AlignLeft className="w-6 h-6" />}
                {activeTab === 'flashcards' && <Layers className="w-6 h-6" />}
                {activeTab === 'quiz' && <HelpCircle className="w-6 h-6" />}
                {activeTab === 'tutor' && <MessageSquare className="w-6 h-6" />}
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold">
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}: Not created yet
                </h2>
                <p className="max-w-sm text-sm text-[var(--ux-muted)]">
                  {unavailableMessage ?? 'Omnave puts you in control. Study artifacts are created manually or on-demand after you choose.'}
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onTabChange('note')}
                  className={PILL_SECONDARY}
                >
                  Return to {noteLabel}
                </button>
              </div>
            </div>
          )}
        </div>
        {showAside && aside}
      </div>
    </div>
  );
}
