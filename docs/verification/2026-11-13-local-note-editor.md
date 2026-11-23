# O1.2 — Main-Desk local note integration

**Date:** 2026-11-13. **Status:** O1.2 verified: automated checks and the signed-in main-browser flow passed. The full offline foundation remains open.

## Result

- `/desk` and `/desk/[workspaceId]` default to the O1.1 local note store. `?storage=hosted` explicitly selects the existing cloud workspaces. The two libraries are not merged or copied.
- The existing editor/autosave controller uses the selected adapter. Local saves do not wait for a network connection, and report `Saved on this device` after the store commits. Storage failures and conflicts keep current text and recovery drafts.
- Recent notes use committed titles, reload when the landing page opens, and refresh on local-window focus. Recent and Back navigation retain storage selection; existing hosted Library links explicitly select cloud storage.
- Local import, flashcard creation, and quizzes are identified as pending. Existing cloud tools remain accessible through Cloud Library. Local note tabs do not mount the hosted quiz flow or fetch hosted note artifacts.
- Existing light surfaces, typography, focus styles, and touch targets are retained. No Supabase schema/auth, service-worker, model, dependency, or deployment changes were made.

## Checks performed

- RED: `tests/local-note-controller.test.mjs` failed on the missing selection module before implementation.
- GREEN: 36 focused controller/autosave/Desk/Library/preview checks passed; rendered-component checks then passed for local/hosted links and honest save feedback.
- `npx --no-install tsc --noEmit`: passed.
- Focused ESLint for touched production code and tests/helper: passed.
- Full `npm test`: **190 passed, 0 failed**. The initial restricted-process run was 189/190 because the welcome test could not reach the running server and tried to launch a conflicting second Next server. Running with access to that server passed all 190 tests. No welcome code or welcome test was changed.
- Replaced the obsolete non-saving upload-preview contract with rendered local/hosted Desk assertions. Existing AnyDoc upload-route/persistence checks continue to pass.

## Main-browser verification

Environment: the real Next development app at `http://127.0.0.1:3000`, using the in-app browser. The user completed sign-in; no credentials were accessed. The original unsigned redirect remains an expected limitation until O1.3.

| Check | Observed result |
| --- | --- |
| Main `/desk` local landing | Shows On this device / Cloud Library, local notes, and honest upcoming local-tool states |
| New note | Opens a runtime-created workspace with an editable title/body |
| Rename and edit | Changed title to `Omnave local save check` and entered a short Markdown test body; feedback changed from Unsaved changes to Saved on this device |
| Full reload | Reopened the same workspace URL with the exact saved title/body and saved feedback |
| Recent title | Back to Desk shows the renamed note, rather than Untitled note |
| Local Quiz tab | Shows the unavailable-on-device explanation and Return to Note; no hosted quiz editor is shown |
| Cloud Library switch | Uses `storage=hosted`; upload, flashcard, and quiz creation controls are available; existing recent links retain that query |
| Return to local and reopen | The local list retains the test note; opening its recent link restores its saved title/body after the cloud round trip |

The synthetic note remains on this browser at `/desk/952aa7d1-8991-4691-b2be-8657bef386ae`. No existing cloud material was edited, copied, or deleted. Browser storage on `127.0.0.1` is separate from `localhost` or a different port. The development server remains available for the user's review.

Only verification records changed after this browser check; the already-green automated suite was not repeated on unchanged application code.

Production build, cold-offline startup, physical-device/accessibility review, and signed-out local access are not certified here. Auth separation is O1.3; the offline shell/readiness and complete browser journey remain O1.4–O1.7. Changes remain uncommitted.
