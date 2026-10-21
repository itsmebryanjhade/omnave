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

  return (
    <div className={`flex flex-col h-full bg-white rounded-2xl border border-neutral-200 shadow-sm ${className}`}>
      {/* Top Header Row: Title & Save Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-neutral-200">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={state.title}
            onChange={handleTitleChange}
            readOnly={readOnly}
            placeholder="Untitled note"
            aria-label="Note title"
            className="w-full text-xl sm:text-2xl font-semibold bg-transparent text-neutral-900 placeholder-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] rounded-md px-1 py-1 min-h-[44px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0 self-end sm:self-center">
          <SaveStatus
            saveState={state.saveState}
            errorMessage={state.errorMessage}
            onRetry={onRetrySave}
          />
          {/* Mode toggle with 44x44px touch targets on mobile */}
          <div className="inline-flex rounded-xl p-1 bg-neutral-100 border border-neutral-200">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              aria-label="Switch to edit mode"
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg min-h-[44px] min-w-[44px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] ${
                viewMode === 'edit'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              aria-label="Switch to preview mode"
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg min-h-[44px] min-w-[44px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] ${
                viewMode === 'preview'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Markdown Toolbar (visible in edit mode) with 44x44px touch targets */}
      {viewMode === 'edit' && !readOnly && (
        <div
          role="toolbar"
          aria-label="Markdown formatting"
          className="flex items-center gap-1 px-4 py-2 bg-neutral-50 border-b border-neutral-200 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => handleToolbarCommand('heading')}
            title="Heading"
            aria-label="Heading"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
          >
            <Heading2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('bold')}
            title="Bold"
            aria-label="Bold"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
          >
            <Bold className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('italic')}
            title="Italic"
            aria-label="Italic"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
          >
            <Italic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('code')}
            title="Code"
            aria-label="Code"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
          >
            <Code className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="w-px h-6 bg-neutral-300 mx-1" aria-hidden="true" />
          <button
            type="button"
            onClick={() => handleToolbarCommand('unordered-list')}
            title="Unordered list"
            aria-label="Unordered list"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
          >
            <List className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleToolbarCommand('ordered-list')}
            title="Ordered list"
            aria-label="Ordered list"
            className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-200 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]"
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
            className="w-full h-full min-h-[300px] resize-none bg-transparent text-neutral-900 leading-relaxed font-sans placeholder-neutral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8] rounded-md p-1"
          />
        ) : (
          <div className="w-full">
            {!state.markdown?.trim() ? (
              <p className="text-neutral-400 italic">Empty note. Type some content in Edit mode.</p>
            ) : (
              <MarkdownRenderer text={state.markdown} theme="light" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
