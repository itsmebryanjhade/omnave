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

interface MarkdownNoteEditorProps {
  state: DeskEditorState;
  dispatch: React.Dispatch<DeskEditorEvent>;
  readOnly?: boolean;
  onRetrySave?: () => void;
  className?: string;
}

export function MarkdownNoteEditor({
  state,
  dispatch,
  readOnly = false,
  onRetrySave,
  className = '',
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

  // Simple, secure, zero-dependency Markdown renderer for preview mode
  const renderSimpleMarkdown = (content: string) => {
    if (!content.trim()) {
      return (
        <p className="text-neutral-400 italic">Empty note. Type some content in Edit mode.</p>
      );
    }

    const lines = content.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('## ')) {
        return (
          <h2 key={idx} className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2">
            {line.slice(3)}
          </h2>
        );
      }
      if (line.startsWith('# ')) {
        return (
          <h1 key={idx} className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-5 mb-3">
            {line.slice(2)}
          </h1>
        );
      }
      if (line.startsWith('- ')) {
        return (
          <li key={idx} className="ml-5 list-disc text-neutral-700 dark:text-neutral-300 my-0.5">
            {line.slice(2)}
          </li>
        );
      }
      if (/^\d+\.\s/.test(line)) {
        const itemText = line.replace(/^\d+\.\s/, '');
        return (
          <li key={idx} className="ml-5 list-decimal text-neutral-700 dark:text-neutral-300 my-0.5">
            {itemText}
          </li>
        );
      }
      if (!line.trim()) {
        return <div key={idx} className="h-3" />;
      }
      return (
        <p key={idx} className="text-neutral-800 dark:text-neutral-200 my-1 leading-relaxed">
          {line}
        </p>
      );
    });
  };

  return (
    <div className={`flex flex-col h-full bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm ${className}`}>
      {/* Top Header Row: Title & Save Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={state.title}
            onChange={handleTitleChange}
            readOnly={readOnly}
            placeholder="Untitled note"
            aria-label="Note title"
            className="w-full text-xl sm:text-2xl font-semibold bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md px-1 py-0.5"
          />
        </div>
        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <SaveStatus
            saveState={state.saveState}
            errorMessage={state.errorMessage}
            onRetry={onRetrySave}
          />
          {/* Mode toggle */}
          <div className="inline-flex rounded-lg p-0.5 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              aria-label="Switch to edit mode"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md min-h-[36px] sm:min-h-[32px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              aria-label="Switch to preview mode"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md min-h-[36px] sm:min-h-[32px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                viewMode === 'preview'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Markdown Toolbar (visible in edit mode) */}
      {viewMode === 'edit' && !readOnly && (
        <div
          role="toolbar"
          aria-label="Markdown formatting"
          className="flex items-center gap-1 px-4 py-2 bg-neutral-50/75 dark:bg-neutral-900/50 border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => handleToolbarCommand('heading')}
            title="Heading"
            aria-label="Heading"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Heading2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('bold')}
            title="Bold"
            aria-label="Bold"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Bold className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('italic')}
            title="Italic"
            aria-label="Italic"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Italic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('code')}
            title="Code"
            aria-label="Code"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Code className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="w-px h-5 bg-neutral-300 dark:bg-neutral-700 mx-1" aria-hidden="true" />
          <button
            type="button"
            onClick={() => handleToolbarCommand('unordered-list')}
            title="Unordered list"
            aria-label="Unordered list"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <List className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('ordered-list')}
            title="Ordered list"
            aria-label="Ordered list"
            className="p-2 sm:p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <ListOrdered className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Editor Body Area */}
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto min-h-[320px]">
        {viewMode === 'edit' ? (
          <textarea
            ref={textareaRef}
            value={state.markdown}
            onChange={handleContentChange}
            readOnly={readOnly}
            placeholder="Write your study notes in Markdown..."
            aria-label="Note content"
            className="w-full h-full min-h-[300px] resize-none bg-transparent text-neutral-800 dark:text-neutral-200 leading-relaxed font-sans placeholder-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md p-1"
          />
        ) : (
          <div className="prose dark:prose-invert max-w-none">
            {renderSimpleMarkdown(state.markdown)}
          </div>
        )}
      </div>
    </div>
  );
}
