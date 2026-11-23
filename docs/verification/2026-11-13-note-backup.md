# O1.6 note export and restore: verification

**Date:** 2026-11-13. **Automated:** 232/232 tests (9 new in `tests/local-note-backup.test.mjs`), `tsc` and scoped `eslint` clean. **Browser:** dev server (`localhost:3000`), headless Edge with a throwaway profile (not the built-in pane, not your browser).

## What exists

- `features/desk/storage/noteBackup.ts`: `exportNoteBackup`, `parseNoteBackup`, `planRestore`, `backupFileName`. Format `{ format: 'omnave-note', schemaVersion: 1, workspace }`, 5 MiB cap.
- `features/desk/storage/localNotes.ts`: optional `previewRestore` / `restoreNote` on the local store (optional so the hosted adapter is unchanged). `restoreNote` re-validates by exporting and re-parsing the note, then writes in one IndexedDB transaction.
- `features/desk/components/NoteBackupControls.tsx`: export of the last committed version, file restore with a preview and confirm step. Shown in the local note view and on the local Desk landing page.
- `package.json`: new `#note-backup` import alias (needed because the Node test runner requires explicit extensions).

## Results

| Check | Result |
| --- | --- |
| Round trip, including the largest allowed note (255-char title, 500,000-char text) | Passes its own 5 MiB limit |
| Rejected before any write | Not JSON, wrong format or version, oversized, mismatched IDs, bad revision, non-text fields, bad dates, over-limit title or text |
| Extra records and fields in a file | Not imported (rebuilt from allowed fields) |
| Browser export | Backup contained only `id, workspaceId, title, markdown, version, updatedAt` |
| Restore the same backup again | Preview said "already in this library with the same content", no write |
| Restore after editing the note | Preview said a different note with that ID exists; "Add copy" created "Backup source (restored copy)" with the backup's text; the edited original was unchanged |
| Invalid file in the UI | Error shown; nothing written |
| Fresh library | After deleting the test profile's local database, restoring created the note with its original IDs; title and body survived a full browser restart |

## Not verified

- **Storage full / quota during restore:** it reuses the store's transaction path, which O1.1 tested with a simulated quota failure, but this exact restore path was not forced to fail.
- **Interrupted transaction in a real browser**, and two-tab races during a restore (O1.7).
- **Native file picker and real download:** the browser run injected a `File` into the input and captured the generated Blob. Saving to disk was not exercised.
- **Keyboard, screen-reader and mobile pass** on the new controls (O1.7).
- **Hosted mode** shows no backup controls by design.
