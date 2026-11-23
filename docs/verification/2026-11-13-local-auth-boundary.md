# O1.3 local/cloud auth boundary: browser acceptance

**Date:** 2026-11-13. **Environment:** dev server at `localhost:3000`, built-in browser pane, no cloud session. Automated: 209/209 tests pass, `tsc` clean.

| Check | Result |
| --- | --- |
| `/desk` with no session | Loads (HTTP 200), no redirect. The "On this device" view is shown. |
| Cloud requests on load | None. The network log shows only page, static and font requests. No Supabase or `/api/*` calls. |
| Create and edit a local note | "New note" opened `/desk/<uuid>`. Title and body were typed and "Saved on this device" appeared. No cloud requests. |
| Reload the workspace URL | Title `O1.3 acceptance` and body `local body survives reload` were restored from IndexedDB. |
| Recent list | The note appears on `/desk` after reload. |
| `/desk?storage=hosted`, no session | Server answers 307 to `/` (curl). Browser lands on `/`. |
| Cloud Library link, client-side | Redirects to `/` with no session. |
| Local library after hosted redirects | `omnave-local-library` still present. |

## Not covered

- Client-side navigation from a public page (`/`) to `/desk`. The landing page has no link to `/desk`, so only the pure helper test (`currentModeFor`) covers it.
- Signed-in hosted Desk, explicit sign-out, and an expired session. Nothing was signed in, and I did not sign the user out of anything.
- Query-only local to hosted switching while signed in, and a two-tab check.
- Dev-server only. This is not evidence of the production offline path (O1.4 onward).

Dev overlay badge "1 Issue" was seen once and not investigated.

Claude client-half changes are described in the assignment file. Nothing was committed.
