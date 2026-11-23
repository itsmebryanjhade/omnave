# O1.4/O1.5 offline shell: production-like verification

**Date:** 2026-11-13. **Build:** isolated copy of the working tree (`next build --webpack`, `npm run build` so `postbuild` ran), served with `next start -p 3100`. The active dev server and `.next` were not used for this check. Automated: 223/223 tests, `tsc` and scoped `eslint` clean.

| Check | Result |
| --- | --- |
| `/offline/desk` rendering | Static (`○`) in the build route table. `/desk` and `/desk/[workspaceId]` stay dynamic. |
| Manifest | `public/offline-assets.json`: 40 assets plus the shell page, version `<BUILD_ID>-<asset hash>`. Derived from the built shell HTML, the page's client-reference manifest, and `static/media`. |
| Install | Fresh headless Edge profile: the worker registered at `/sw.js?v=<version>`, took control, and `omnave-shell-<version>` held all 41 entries. |
| Local note | At `/offline/desk`, a new note opened at `/desk/<uuid>`; title and body were typed and `Saved on this device` appeared. |
| **Cold offline start** | Production server stopped (port refused connections) and the browser fully closed and restarted. Opening `/desk/<uuid>` (a runtime-created ID never rendered by the server) showed the saved title `Cold offline note` and the body. `/desk` also loaded the local landing page. |

## Unit-level behavior (`tests/offline-shell-cache.test.mjs`, `offline-desk-routing.test.mjs`)

Partial precache fails installation and leaves the previous complete cache; a manifest/worker version mismatch is rejected; activation removes only obsolete `omnave-shell-*` caches; offline Desk navigations (not `?storage=hosted`) get the shell; API, Supabase and RSC requests are never intercepted or cached; assets are served from the current version's cache only.

## Not verified / known gaps

- **Generic offline fallback for non-Desk routes** (for example `/home`, `/~offline`, `?storage=hosted`) is served but then hydrates the app, whose sign-in guard redirects and fails to fetch, ending in Next's "This page couldn't load". Pre-existing behavior, not part of the local Desk path.
- **Hosted navigation offline** was observed not to show the local shell; there is no useful hosted offline experience.
- **Update flow:** a second build's worker was not exercised in a real browser (unit tests cover install failure and activation cleanup). The worker does not skip waiting, so an open tab keeps its version until closed.
- **Readiness UI:** `PWAProvider` exposes `useOfflineShellStatus()` (`preparing | ready | failed | unsupported`) but no component shows it yet.
- **Vercel:** whether `postbuild` output in `public/` is deployed was not checked; that belongs to the release gate.
- **Browsers:** Edge (Chromium) headless only. The built-in browser pane does not support service workers. Safari/iOS and installed-PWA behavior are untested (O7).
- **Not covered:** quota denial, storage eviction, two-tab conflicts and backup/restore (O1.6/O1.7).

## Incident note

While stopping the test server I also stopped the project's `next dev` process by mistake. I restarted it with `npm run dev` (port 3000, 200 OK).
