'use client';

import { useState, useEffect, useCallback } from 'react';
import type { NoteSource, SaveNoteInput } from './types';
import {
  createDeskEditorState,
  deskEditorReducer,
  type DeskEditorEvent,
  type DeskEditorState,
} from '#desk-model';

export const DEFAULT_DEBOUNCE_MS = 750;
export const DRAFT_KEY_PREFIX = 'omnave:note-draft:';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface NoteDraft {
  sourceId: string;
  expectedVersion: number;
  title: string;
  markdown: string;
  updatedAt: string;
}

export interface NoteAutosaveControllerOptions {
  initialNote: NoteSource;
  saveNote: (input: SaveNoteInput) => Promise<NoteSource>;
  storage?: KeyValueStorage;
  debounceMs?: number;
  onStateChange?: (state: DeskEditorState) => void;
}

function isNoteDraft(value: unknown, sourceId: string): value is NoteDraft {
  if (!value || typeof value !== 'object') return false;

  const draft = value as Partial<NoteDraft>;
  return (
    draft.sourceId === sourceId &&
    Number.isInteger(draft.expectedVersion) &&
    typeof draft.title === 'string' &&
    typeof draft.markdown === 'string' &&
    typeof draft.updatedAt === 'string'
  );
}

export class NoteAutosaveController {
  private note: NoteSource;
  private saveNoteFn: (input: SaveNoteInput) => Promise<NoteSource>;
  private storage?: KeyValueStorage;
  private debounceMs: number;
  private state: DeskEditorState;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private hasQueuedSave = false;
  private draftRecovered = false;
  public onStateChange?: (state: DeskEditorState) => void;

  constructor(options: NoteAutosaveControllerOptions) {
    this.note = options.initialNote;
    this.saveNoteFn = options.saveNote;
    this.storage = options.storage;
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    this.onStateChange = options.onStateChange;

    this.state = createDeskEditorState(this.note);

    // Attempt local draft recovery
    if (this.storage) {
      try {
        const raw = this.storage.getItem(this.getDraftKey());
        if (raw) {
          const draft: unknown = JSON.parse(raw);
          if (
            isNoteDraft(draft, this.note.id) &&
            (draft.title !== this.note.title || draft.markdown !== this.note.markdown)
          ) {
            const hasVersionConflict = draft.expectedVersion !== this.note.version;
            this.state = {
              ...this.state,
              title: draft.title,
              markdown: draft.markdown,
              editRevision: 1,
              saveState: hasVersionConflict ? 'conflict' : 'dirty',
              errorMessage: hasVersionConflict
                ? 'This local draft was created from an older version.'
                : null,
            };
            this.draftRecovered = true;
          }
        }
      } catch {
        // Corrupted draft, ignore
      }
    }
  }

  private getDraftKey(): string {
    return `${DRAFT_KEY_PREFIX}${this.note.id}`;
  }

  public setOnStateChange(cb?: (state: DeskEditorState) => void): void {
    this.onStateChange = cb;
  }

  public getState(): DeskEditorState {
    return this.state;
  }

  public isDraftRecovered(): boolean {
    return this.draftRecovered;
  }

  private notifyState(): void {
    if (this.onStateChange) {
      this.onStateChange(this.state);
    }
  }

  private persistDraft(): void {
    if (!this.storage) return;
    try {
      const draft: NoteDraft = {
        sourceId: this.note.id,
        expectedVersion: this.state.note.version,
        title: this.state.title,
        markdown: this.state.markdown,
        updatedAt: new Date().toISOString(),
      };
      this.storage.setItem(this.getDraftKey(), JSON.stringify(draft));
    } catch {
      // Storage unavailable or quota exceeded
    }
  }

  public clearDraft(): void {
    this.draftRecovered = false;
    if (this.storage) {
      try {
        this.storage.removeItem(this.getDraftKey());
      } catch {
        // Storage unavailable
      }
    }
  }

  private scheduleSave(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.triggerSave();
    }, this.debounceMs);
  }

  public start(): void {
    if (this.state.saveState === 'dirty') {
      this.scheduleSave();
    }
  }

  private applyEdit(
    event: Extract<DeskEditorEvent, { type: 'EDIT_TITLE' | 'EDIT_MARKDOWN' | 'EDIT' }>,
  ): void {
    const previousState = this.state;
    const nextState = deskEditorReducer(previousState, event);
    if (nextState === previousState) return;

    const hasConflict = previousState.saveState === 'conflict';
    this.state = hasConflict
      ? { ...nextState, saveState: 'conflict', errorMessage: previousState.errorMessage }
      : nextState;
    this.persistDraft();
    this.notifyState();
    if (!hasConflict) this.scheduleSave();
  }

  public editTitle(title: string): void {
    this.applyEdit({ type: 'EDIT_TITLE', title });
  }

  public editMarkdown(markdown: string): void {
    this.applyEdit({ type: 'EDIT_MARKDOWN', markdown });
  }

  public edit(
    titleOrOptions?: string | { title?: string; markdown?: string },
    maybeMarkdown?: string,
  ): void {
    let nextTitle: string | undefined;
    let nextMarkdown: string | undefined;

    if (typeof titleOrOptions === 'object' && titleOrOptions !== null) {
      nextTitle = titleOrOptions.title;
      nextMarkdown = titleOrOptions.markdown;
    } else {
      nextTitle = titleOrOptions;
      nextMarkdown = maybeMarkdown;
    }

    this.applyEdit({
      type: 'EDIT',
      title: nextTitle,
      markdown: nextMarkdown,
    });
  }

  public dispatch(event: DeskEditorEvent): void {
    switch (event.type) {
      case 'EDIT_TITLE':
        this.editTitle(event.title);
        break;
      case 'EDIT_MARKDOWN':
        this.editMarkdown(event.markdown);
        break;
      case 'EDIT':
        this.edit(event.title, event.markdown);
        break;
      case 'RESET_NOTE':
        this.note = event.note;
        this.state = deskEditorReducer(this.state, event);
        this.clearDraft();
        this.notifyState();
        break;
      default:
        this.state = deskEditorReducer(this.state, event);
        this.notifyState();
    }
  }

  public async triggerSave(): Promise<void> {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    // Single-flight guard: if a save is currently in flight, queue exactly one newest save
    if (this.state.inFlightRevision !== null) {
      this.hasQueuedSave = true;
      return;
    }

    // Only save if there are unsaved edits
    if (
      this.state.saveState !== 'dirty' &&
      this.state.saveState !== 'offline' &&
      this.state.saveState !== 'error'
    ) {
      return;
    }

    if (this.state.editRevision <= this.state.lastSavedRevision) {
      return;
    }

    const revision = this.state.editRevision;
    this.state = deskEditorReducer(this.state, { type: 'SAVE_START', revision });
    this.notifyState();

    try {
      const response = await this.saveNoteFn({
        sourceId: this.note.id,
        expectedVersion: this.state.note.version,
        title: this.state.title,
        markdown: this.state.markdown,
      });
      this.handleSaveSuccess(revision, {
        version: response.version,
        updatedAt: response.updatedAt,
      });
    } catch (err: unknown) {
      this.handleSaveFailure(revision, err);
    }
  }

  public handleSaveSuccess(
    revision: number,
    response: { version: number; updatedAt: string },
  ): void {
    this.state = deskEditorReducer(this.state, {
      type: 'SAVE_SUCCESS',
      revision,
      response,
    });

    // Clear draft only when all local edits are safely acknowledged
    if (this.state.editRevision === revision) {
      this.draftRecovered = false;
      if (this.storage) {
        try {
          this.storage.removeItem(this.getDraftKey());
        } catch {
          // Storage unavailable
        }
      }
    }

    this.notifyState();

    // If an edit occurred while this save was in flight, immediately run the queued save
    if (this.hasQueuedSave || this.state.saveState === 'dirty') {
      this.hasQueuedSave = false;
      void this.triggerSave();
    }
  }

  public handleSaveFailure(revision: number, error: unknown): void {
    const anyErr = error as { status?: number; code?: string; message?: string; name?: string } | null;
    const isConflict =
      anyErr?.status === 409 ||
      anyErr?.code === 'SOURCE_VERSION_CONFLICT' ||
      String(anyErr?.message).includes('SOURCE_VERSION_CONFLICT');

    const isOffline =
      !isConflict &&
      (anyErr?.code === 'NETWORK_ERROR' ||
        anyErr?.name === 'TypeError' ||
        String(anyErr?.message).toLowerCase().includes('fetch') ||
        String(anyErr?.message).toLowerCase().includes('network'));

    const errorType = isConflict ? 'conflict' : isOffline ? 'offline' : 'error';

    this.state = deskEditorReducer(this.state, {
      type: 'SAVE_FAILURE',
      revision,
      errorType,
      message: anyErr?.message,
    });

    // Keep draft safely in storage for offline/conflict recovery
    this.persistDraft();
    this.notifyState();
  }

  public handleOnline(): void {
    if (this.state.saveState === 'offline' || this.state.saveState === 'dirty') {
      void this.triggerSave();
    }
  }

  public async retry(): Promise<void> {
    if (this.state.saveState === 'error' || this.state.saveState === 'offline') {
      this.state = {
        ...this.state,
        saveState: 'dirty',
        errorMessage: null,
      };
      this.notifyState();
    }
    return this.triggerSave();
  }

  public dispose(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }
}

export interface UseNoteAutosaveOptions {
  initialNote: NoteSource;
  saveNote: (input: SaveNoteInput) => Promise<NoteSource>;
  storage?: KeyValueStorage;
  debounceMs?: number;
  onlineTarget?: EventTarget | null;
}

export function useNoteAutosave(options: UseNoteAutosaveOptions) {
  const { initialNote, saveNote, storage, debounceMs, onlineTarget } = options;

  const [controller] = useState(() => {
    const resolvedStorage =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

    return new NoteAutosaveController({
      initialNote,
      saveNote,
      storage: resolvedStorage,
      debounceMs: debounceMs ?? DEFAULT_DEBOUNCE_MS,
    });
  });

  const [state, setState] = useState<DeskEditorState>(() => controller.getState());
  const [isDraftRecovered, setIsDraftRecovered] = useState<boolean>(() =>
    controller.isDraftRecovered(),
  );

  useEffect(() => {
    controller.setOnStateChange((nextState) => {
      setState(nextState);
      setIsDraftRecovered(controller.isDraftRecovered());
    });
    controller.start();

    const target =
      onlineTarget !== undefined
        ? onlineTarget
        : typeof window !== 'undefined'
          ? window
          : null;

    const handleOnline = () => {
      controller.handleOnline();
    };

    target?.addEventListener?.('online', handleOnline);

    return () => {
      target?.removeEventListener?.('online', handleOnline);
      controller.setOnStateChange(undefined);
      controller.dispose();
    };
  }, [controller, onlineTarget]);

  const dispatch = useCallback(
    (event: DeskEditorEvent) => {
      controller.dispatch(event);
    },
    [controller],
  );

  const editTitle = useCallback(
    (title: string) => {
      controller.editTitle(title);
    },
    [controller],
  );

  const editMarkdown = useCallback(
    (markdown: string) => {
      controller.editMarkdown(markdown);
    },
    [controller],
  );

  const edit = useCallback(
    (title?: string, markdown?: string) => {
      controller.edit(title, markdown);
    },
    [controller],
  );

  const retry = useCallback(async () => {
    await controller.retry();
  }, [controller]);

  const clearDraft = useCallback(() => {
    controller.clearDraft();
    setIsDraftRecovered(false);
  }, [controller]);

  return {
    state,
    dispatch,
    editTitle,
    editMarkdown,
    edit,
    retry,
    isDraftRecovered,
    clearDraft,
  };
}
