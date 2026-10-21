'use client';

import React from 'react';
import Link from 'next/link';
import {
  FileText,
  Upload,
  BookOpen,
  Plus,
  Clock,
  Layers,
  HelpCircle,
  Loader2,
} from 'lucide-react';
import type { WorkspaceSummary } from '../types';

interface DeskLandingProps {
  recent: WorkspaceSummary[];
  onCreateNote: () => void;
  creating?: boolean;
}

export function DeskLanding({
  recent,
  onCreateNote,
  creating = false,
}: DeskLandingProps) {
  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-8 sm:py-12 space-y-10">
      {/* Title & Introduction */}
      <div className="space-y-2 text-left">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900">
          Study Desk
        </h1>
        <p className="text-base text-neutral-600">
          Your focused workspace. Create notes, study materials, or resume your recent work.
        </p>
      </div>

      {/* Primary Creation Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* New note */}
        <button
          type="button"
          onClick={onCreateNote}
          disabled={creating}
          className="group relative flex flex-col items-start p-6 bg-white rounded-2xl border border-neutral-200 hover:border-[#6949a8]/50 hover:shadow-md transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] min-h-[140px] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-[#6949a8] flex items-center justify-center mb-4 transition-transform group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
            {creating ? (
              <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FileText className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <span className="font-semibold text-neutral-900 text-lg mb-1 flex items-center gap-1.5">
            New note
            <Plus className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#6949a8] motion-reduce:transform-none motion-reduce:transition-opacity" />
          </span>
          <span className="text-sm text-neutral-500">
            Start a fresh Markdown note with instant autosave.
          </span>
        </button>

        {/* Upload material (PDF only for now) */}
        <Link
          href="/upload"
          className="group relative flex flex-col items-start p-6 bg-white rounded-2xl border border-neutral-200 hover:border-[#6949a8]/50 hover:shadow-md transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] min-h-[140px]"
        >
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 transition-transform group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-semibold text-neutral-900 text-lg mb-1 flex items-center gap-1.5">
            Upload material
          </span>
          <span className="text-sm text-neutral-500">
            Bring in your PDF to study side-by-side.
          </span>
        </Link>

        {/* Choose from Library */}
        <Link
          href="/library"
          className="group relative flex flex-col items-start p-6 bg-white rounded-2xl border border-neutral-200 hover:border-[#6949a8]/50 hover:shadow-md transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] min-h-[140px]"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 transition-transform group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-semibold text-neutral-900 text-lg mb-1 flex items-center gap-1.5">
            Choose from Library
          </span>
          <span className="text-sm text-neutral-500">
            Open past notes, documents, or flashcard sets.
          </span>
        </Link>
      </div>

      {/* Planned Creation Modes (Honest disabled state) */}
      <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
        <span className="font-medium text-neutral-700">Upcoming Desk tools:</span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-400 cursor-not-allowed min-h-[36px]">
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New flashcard deck (coming soon)</span>
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-400 cursor-not-allowed min-h-[36px]">
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New practice quiz (coming soon)</span>
        </span>
      </div>

      {/* Recent Workspaces */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-neutral-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-neutral-500" aria-hidden="true" />
            <span>Recent Workspaces</span>
          </h2>
          {recent.length > 0 && (
            <Link
              href="/library"
              className="text-xs font-semibold text-[#6949a8] hover:underline p-2 min-h-[44px] inline-flex items-center"
            >
              View all in Library
            </Link>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/50 space-y-2">
            <p className="font-medium text-neutral-700">
              No recent workspaces yet
            </p>
            <p className="text-sm text-neutral-500 max-w-sm mx-auto">
              Start with a new note, upload your study material, or browse existing items in your Library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {recent.map((workspace) => (
              <Link
                key={workspace.id}
                href={`/desk/${workspace.id}`}
                className="group p-4 bg-white rounded-xl border border-neutral-200 hover:border-[#6949a8]/50 hover:shadow-xs transition-all flex flex-col justify-between min-h-[110px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
              >
                <div>
                  <h3 className="font-medium text-neutral-900 truncate group-hover:text-[#6949a8] transition-colors">
                    {workspace.title || 'Untitled workspace'}
                  </h3>
                  <span className="inline-block mt-1 text-xs text-neutral-500 capitalize">
                    {workspace.sourceType === 'note' ? 'Manual note' : workspace.sourceType || 'Workspace'}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                  <span>Tab: {workspace.lastOpenedTab}</span>
                  <span>{new Date(workspace.updatedAt).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
