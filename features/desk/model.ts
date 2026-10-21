import type { NoteSource, SaveState } from './types.ts';

export interface DeskEditorState {
  note: NoteSource;
  title: string;
  markdown: string;
  saveState: SaveState;
  editRevision: number;
  lastSavedRevision: number;
  inFlightRevision: number | null;
  errorMessage: string | null;
}

export type DeskEditorEvent =
  | { type: 'EDIT_TITLE'; title: string }
  | { type: 'EDIT_MARKDOWN'; markdown: string }
  | { type: 'EDIT'; title?: string; markdown?: string }
  | { type: 'SAVE_START'; revision: number }
  | {
      type: 'SAVE_SUCCESS';
      revision: number;
      response: { version: number; updatedAt: string };
    }
  | {
      type: 'SAVE_FAILURE';
      revision: number;
      errorType: 'offline' | 'conflict' | 'error';
      message?: string;
    }
  | { type: 'RESET_NOTE'; note: NoteSource };

export function createDeskEditorState(note: NoteSource): DeskEditorState {
  return {
    note,
    title: note.title,
    markdown: note.markdown,
    saveState: 'saved',
    editRevision: 0,
    lastSavedRevision: 0,
    inFlightRevision: null,
    errorMessage: null,
  };
}

export function deskEditorReducer(
  state: DeskEditorState,
  event: DeskEditorEvent,
): DeskEditorState {
  switch (event.type) {
    case 'EDIT_TITLE': {
      if (event.title === state.title) {
        return state;
      }
      return {
        ...state,
        title: event.title,
        editRevision: state.editRevision + 1,
        saveState: state.inFlightRevision !== null ? state.saveState : 'dirty',
        errorMessage: null,
      };
    }
    case 'EDIT_MARKDOWN': {
      if (event.markdown === state.markdown) {
        return state;
      }
      return {
        ...state,
        markdown: event.markdown,
        editRevision: state.editRevision + 1,
        saveState: state.inFlightRevision !== null ? state.saveState : 'dirty',
        errorMessage: null,
      };
    }
    case 'EDIT': {
      const nextTitle = event.title !== undefined ? event.title : state.title;
      const nextMarkdown =
        event.markdown !== undefined ? event.markdown : state.markdown;
      if (nextTitle === state.title && nextMarkdown === state.markdown) {
        return state;
      }
      return {
        ...state,
        title: nextTitle,
        markdown: nextMarkdown,
        editRevision: state.editRevision + 1,
        saveState: state.inFlightRevision !== null ? state.saveState : 'dirty',
        errorMessage: null,
      };
    }
    case 'SAVE_START': {
      return {
        ...state,
        saveState: 'saving',
        inFlightRevision: event.revision,
        errorMessage: null,
      };
    }
    case 'SAVE_SUCCESS': {
      if (event.revision !== state.inFlightRevision) {
        return state;
      }
      const isUpToDate = state.editRevision === event.revision;
      return {
        ...state,
        note: {
          ...state.note,
          version: event.response.version,
          updatedAt: event.response.updatedAt,
        },
        lastSavedRevision: event.revision,
        inFlightRevision: null,
        saveState: isUpToDate ? 'saved' : 'dirty',
        errorMessage: null,
      };
    }
    case 'SAVE_FAILURE': {
      if (event.revision !== state.inFlightRevision) {
        return state;
      }
      return {
        ...state,
        saveState: event.errorType,
        inFlightRevision: null,
        errorMessage: event.message ?? null,
      };
    }
    case 'RESET_NOTE': {
      return createDeskEditorState(event.note);
    }
    default:
      return state;
  }
}
