'use client';

import React, { useState, useRef } from 'react';
import {
  Bold,
  Italic,
  Code,
  Heading2,
  List,
  ListOrdered,
  Eye,
  Edit3,
} from 'lucide-react';
import type { DeskEditorEvent, DeskEditorState } from '../model';
import type { MarkdownCommand } from '../markdown';
import { applyMarkdownCommand } from '../markdown';
import { SaveStatus } from './SaveStatus';
import { MarkdownRenderer } from '@/components/lesson/MarkdownRenderer';
import { noteStats } from '../noteStats';

interface MarkdownNoteEditorProps {
  state: DeskEditorState;
  dispatch: React.Dispatch<DeskEditorEvent>;
  readOnly?: boolean;
  onRetrySave?: () => void;
  className?: string;
  savedLabel?: string;
  titleLabel?: string;
  contentLabel?: string;
  placeholder?: string;
}

export function MarkdownNoteEditor({
  state,
  dispatch,
  readOnly = false,
  onRetrySave,
  className = '',
  savedLabel,
  titleLabel = 'Note title',
  contentLabel = 'Note content',
  placeholder = 'Start writing. Use # for headings, - for lists.\nWrite Term :: Definition on a line to turn it into a flashcard.',
}: MarkdownNoteEditorProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'EDIT_TITLE', title: e.target.value });
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    dispatch({ type: 'EDIT_MARKDOWN', markdown: e.target.value });
  };

  const handleToolbarCommand = (command: MarkdownCommand) => {
    if (readOnly || !textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const result = applyMarkdownCommand({
      command,
      text: state.markdown,
      selectionStart: start,
      selectionEnd: end,
    });

    dispatch({ type: 'EDIT_MARKDOWN', markdown: result.text });

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(
          result.selectionStart,
          result.selectionEnd,
        );
      }
    });
  };

  const stats = noteStats(state.markdown ?? '');

  return (
    <div className={`flex h-full min-h-[calc(100vh-220px)] flex-col rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)] ${className}`}>
      {/* The title has its own full-width row so long titles are not cut short. */}
      <div className="px-4 pt-4 sm:px-6">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={state.title}
            onChange={handleTitleChange}
            readOnly={readOnly}
            placeholder="Untitled note"
            aria-label={titleLabel}
            className="w-full min-h-[44px] rounded-md bg-transparent px-1 py-1 text-xl font-semibold sm:text-2xl text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          />
        </div>
      </div>

      {/* One row under it: formatting on the left (edit mode), save status and Edit/Preview on the right. */}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-2 sm:px-6">
      {viewMode === 'edit' && !readOnly && (
        <div
          role="toolbar"
          aria-label="Markdown formatting"
          className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--ux-border)] bg-[var(--ux-canvas)] p-1"
        >
          <button
            type="button"
            onClick={() => handleToolbarCommand('heading')}
            title="Heading"
            aria-label="Heading"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <Heading2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('bold')}
            title="Bold"
            aria-label="Bold"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <Bold className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('italic')}
            title="Italic"
            aria-label="Italic"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <Italic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('code')}
            title="Code"
            aria-label="Code"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <Code className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="mx-1 h-6 w-px bg-[var(--ux-border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => handleToolbarCommand('unordered-list')}
            title="Unordered list"
            aria-label="Unordered list"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <List className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('ordered-list')}
            title="Ordered list"
            aria-label="Ordered list"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          >
            <ListOrdered className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
        <div className="ml-auto flex min-w-0 flex-nowrap items-center justify-between gap-2">
          <SaveStatus
            saveState={state.saveState}
            errorMessage={state.errorMessage}
            onRetry={onRetrySave}
            savedLabel={savedLabel}
          />
          {/* Mode toggle with 44x44px touch targets on mobile */}
          <div className="inline-flex shrink-0 rounded-full border border-[var(--ux-border)] bg-[var(--ux-canvas)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              aria-label="Switch to edit mode"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] ${
                viewMode === 'edit'
                  ? 'bg-[var(--ux-surface)] font-semibold text-[var(--ux-ink)]'
                  : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'
              }`}
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              aria-label="Switch to preview mode"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] ${
                viewMode === 'preview'
                  ? 'bg-[var(--ux-surface)] font-semibold text-[var(--ux-ink)]'
                  : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'
              }`}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor Body Area */}
      <div className="flex min-h-[420px] flex-1 flex-col overflow-y-auto p-4 sm:p-6">
        {viewMode === 'edit' ? (
          <textarea
            ref={textareaRef}
            value={state.markdown}
            onChange={handleContentChange}
            readOnly={readOnly}
            placeholder={placeholder}
            aria-label={contentLabel}
            className="min-h-[380px] w-full flex-1 resize-none rounded-md bg-transparent p-1 font-sans text-base leading-7 text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
          />
        ) : (
          <div className="w-full">
            {!state.markdown?.trim() ? (
              <p className="text-[var(--ux-muted)] italic">Empty note. Type some content in Edit mode.</p>
            ) : (
              <MarkdownRenderer text={state.markdown} theme="light" />
            )}
          </div>
        )}
      </div>

      <footer aria-label="Note statistics" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--ux-border)] px-4 py-3 text-xs text-[var(--ux-muted)] sm:px-6">
        <span>{stats.words} {stats.words === 1 ? 'word' : 'words'}</span>
        <span aria-hidden="true">·</span>
        <span>{stats.minutes} min read</span>
        <span aria-hidden="true">·</span>
        <span>{stats.headings} {stats.headings === 1 ? 'heading' : 'headings'}</span>
      </footer>
    </div>
  );
}
