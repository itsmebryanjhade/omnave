'use client';

import React, { useRef, useState } from 'react';
import type { DeskNoteStore, RestoreResult } from '../storage/localNotes';
import { backupFileName, exportNoteBackup, MAX_BACKUP_BYTES, parseNoteBackup } from '../storage/noteBackup';
import type { WorkspaceDetail } from '../types';

import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';

interface Pending { note: WorkspaceDetail; result: RestoreResult }

/** Notes-only backup for the local Library: export the saved note, preview and confirm a restore. */
export function NoteBackupControls({ notes, workspaceId, navigate, bare = false }: {
  notes: DeskNoteStore;
  workspaceId?: string;
  navigate: (url: string) => void;
  /** Inside a study tools card: no border, background or padding of its own. */
  bare?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<{ kind: 'status' | 'alert'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!notes.restoreNote || !notes.previewRestore) return null;
  const { previewRestore, restoreNote } = notes;
  const fail = (error: unknown) => setMessage({ kind: 'alert', text: error instanceof Error ? error.message : 'Something went wrong. Your saved notes are unchanged.' });

  const exportSaved = async () => {
    if (!workspaceId) return;
    setBusy(true);
    setMessage(null);
    try {
      const saved = await notes.getWorkspace(workspaceId); // the committed version, not unsaved edits
      const url = URL.createObjectURL(new Blob([exportNoteBackup(saved)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFileName(saved);
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ kind: 'status', text: 'Backup downloaded. It contains this note’s last saved text only.' });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setPending(null);
    setMessage(null);
    setBusy(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('This backup is larger than 5 MiB, so it was not opened.');
      const note = parseNoteBackup(await file.text());
      setPending({ note, result: await previewRestore(note) });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const result = pending.result.outcome === 'unchanged' ? pending.result : await restoreNote(pending.note);
      setPending(null);
      navigate(`/desk/${result.workspaceId}`);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const title = pending?.note.title;
  const text = !pending ? '' : pending.result.outcome === 'created'
    ? `Restore “${title}” as a note in this library.`
    : pending.result.outcome === 'unchanged'
      ? `“${title}” is already in this library with the same content. Nothing will change.`
      : 'A different note with this ID is already here and will stay unchanged. The backup will be added as a separate copy.';

  return (
    <section aria-label="Note backup" className={`space-y-3 text-sm text-[var(--ux-ink)] ${bare ? '' : 'rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4'}`}>
      <p className="text-xs leading-5 text-[var(--ux-muted)]">Backups include this note and its attached text copies. Original files, cards, quizzes and the rest of your Library are not included.</p>
      {/* In a study tools card the two buttons are full-width white pills, like the other tool cards. */}
      <div className={bare ? 'grid gap-2' : 'flex flex-wrap gap-2'}>
        {workspaceId && <button type="button" className={bare ? `${button} border-transparent` : button} onClick={() => void exportSaved()} disabled={busy}>Export note backup</button>}
        <button type="button" className={bare ? `${button} border-transparent` : button} onClick={() => input.current?.click()} disabled={busy}>Restore from backup</button>
        <input ref={input} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Choose a note backup file" onChange={(event) => void chooseFile(event.target.files?.[0])} />
      </div>
      {pending && (
        <div role="status" className="space-y-2">
          <p>{text}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => void confirm()} disabled={busy}>
              {pending.result.outcome === 'unchanged' ? 'Open note' : pending.result.outcome === 'created' ? 'Restore note' : 'Add copy'}
            </button>
            <button type="button" className={button} onClick={() => setPending(null)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role={message.kind} className={message.kind === 'alert' ? 'text-red-700' : undefined}>{message.text}</p>}
    </section>
  );
}
