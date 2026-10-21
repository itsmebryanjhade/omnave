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
import type { WorkspaceDetail, WorkspaceSummary, WorkspaceTab } from '../types';

interface DeskWorkspaceProps {
  workspace: WorkspaceSummary | WorkspaceDetail;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  children?: React.ReactNode;
  className?: string;
}

export function DeskWorkspace({
  workspace,
  activeTab,
  onTabChange,
  children,
  className = '',
}: DeskWorkspaceProps) {
  const noteLabel = workspace.sourceType === 'upload' ? 'Source' : 'Note';

  const tabs: { key: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    {
      key: 'note',
      label: noteLabel,
      icon: <FileText className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'summary',
      label: 'Summary',
      icon: <AlignLeft className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'flashcards',
      label: 'Flashcards',
      icon: <Layers className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'quiz',
      label: 'Quiz',
      icon: <HelpCircle className="w-4 h-4" aria-hidden="true" />,
    },
    {
      key: 'tutor',
      label: 'Tutor',
      icon: <MessageSquare className="w-4 h-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className={`flex flex-col h-full w-full max-w-6xl mx-auto px-2 sm:px-4 py-2 sm:py-4 gap-3 ${className}`}>
      {/* Top Workspace Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <Link
            href="/desk"
            className="p-1.5 -ml-1 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            aria-label="Back to Desk"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {workspace.title || 'Untitled workspace'}
            </h1>
            <p className="text-xs text-neutral-500 truncate">
              Study Desk · {noteLabel}
            </p>
          </div>
        </div>

        {/* Tab Strip */}
        <nav
          role="tablist"
          aria-label="Study tool tabs"
          className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl overflow-x-auto"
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  isActive
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Panel Content Slot */}
      <div
        role="tabpanel"
        id={`workspace-tabpanel-${activeTab}`}
        aria-labelledby={`workspace-tab-${activeTab}`}
        className="flex-1 min-h-0"
      >
        {activeTab === 'note' ? (
          children
        ) : (
          <div className="h-full min-h-[360px] flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/20 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
              {activeTab === 'summary' && <AlignLeft className="w-6 h-6" />}
              {activeTab === 'flashcards' && <Layers className="w-6 h-6" />}
              {activeTab === 'quiz' && <HelpCircle className="w-6 h-6" />}
              {activeTab === 'tutor' && <MessageSquare className="w-6 h-6" />}
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
                {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}: Not created yet
              </h2>
              <p className="text-sm text-neutral-500 max-w-sm">
                Omnave puts you in control. Study artifacts are created manually or on-demand after you choose.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onTabChange('note')}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                Return to {noteLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
