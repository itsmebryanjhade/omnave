# O1.7 offline notes: end-to-end verification

**Date:** 2026-11-13. **Environment:** Windows 11, Node 26, Next.js with webpack. Production build made in an isolated copy of the working tree (`npm run build`, so `postbuild` ran: 40 assets, version `TlSc5UzXa-gzJjmr0oxrS-0c8a56bb`) and served with `next start -p 3100`. Driven through headless Microsoft Edge with a throwaway profile (the built-in pane cannot register service workers). The dev server and `.next` on port 3000 were not used for the offline checks. No user session existed in the test profile.

**Automated:** 232/232 tests, `tsc` clean, `eslint` on the touched areas has 0 errors (9 pre-existing style warnings).

## Results

| Gate | Result |
| --- | --- |
| Prepared install, then network removed | A previous build's shell was installed first. The new build's shell installed as a waiting worker (no `skipWaiting`), and after the browser restarted it became active. The old `omnave-shell-*` cache was deleted. An unrelated cache (`unrelated-cache`) and `omnave-local-library` were untouched. |
| Cold offline start | Production server stopped (connections refused). Browser restarted. `/desk` loaded the local landing page from the shell. |
| Create, rename, type, save | New note created offline, title and body typed; `Saved on this device` appeared. |
| Runtime-created URL | Cold navigation to `/desk/<new uuid>` reopened the note with its title and body. |
| Export and restore offline | Export produced a backup; restoring it reported "already in this library with the same content". |
| No cloud request | Network events during the whole flow went only to `localhost:3100` and only for shell assets (plus a failed same-origin `offline-assets.json` check by `PWAProvider`). No Supabase and no `/api/*` request. No model or sign-in was needed. |
| Storage full | With `IDBObjectStore.put` forced to throw `QuotaExceededError`: the label did not say Saved, the editor showed "Device storage is full. Your previous saved note is unchanged." with Retry, the typed text stayed visible, the database still held the previous saved text, and the edit was kept as a `localStorage` recovery draft. After reload the text was restored and saved. |
| Missing ID | Earlier dev check: an unknown workspace ID shows a recoverable "not saved in this browser" page. |
| Expired or no cloud session | The test profile had no session; every local path above worked. |
| Corrupt or conflicting backup | Covered in O1.6 ([evidence](2026-11-13-note-backup.md)): corrupt and wrong-format files rejected, a conflicting note is kept and the import becomes a copy. |
| Update preserves the database | See the first row. |
| Keyboard | Tab order in the note view is logical and reaches "Export note backup" and "Restore from backup", both 44 px tall with a visible focus ring. |
| Mobile (375 px) | No horizontal scroll; layout and bottom navigation render correctly (screenshot reviewed). |
| Reduced motion | `prefers-reduced-motion: reduce` was emulated and matched; spinners use `motion-reduce:animate-none`. No animation was measured. |

## Defects and observations

1. **Header controls under 44 px (fixed):** "Back to Study Desk", "View notifications" and "Open settings menu" were 40 px tall at 375 px, and "Back to Study Desk" (like the two other back buttons) had its outline removed with no replacement ring. `components/Header.tsx` now uses 44 px targets and a 2 px focus ring (white on the purple header, purple on flat white pages). Rechecked in the dev browser at 375 px: all three are 44×44, and a keyboard-focused Back button shows the ring once its 150 ms `transition-all` finishes (an immediate read still sees 0). Only the Study Desk, Library and Back variants in the Desk header were touched; other pages' header buttons were not audited.
2. **Recovery banner:** after the storage-full reload the editor showed the recovered text as already saved, and the "Unsaved local draft recovered" banner was not seen. The data was safe, but the user is not told it was recovered. Low severity; belongs to O1.2.
3. **Generic offline fallback for non-Desk routes** still ends in Next's error page (see the [shell record](2026-11-13-offline-shell.md)).
4. **`lib/offlineStorage.ts`** `clearOfflineStudyData()` calls `localforage.clear()`. It is configured for the separate `Omnave` / `omnave_offline_store` cache, not `omnave-local-library`, and no code deletes the authoritative database.

## Not verified

- **Real sign-out and account switching:** no real session was available, and entering credentials is not something I do. Static evidence only (item 4).
- **Two tabs saving the same version** in the actual editor. O1.1 covered independent-context conflicts at the store level and the controller tests cover preserving the losing draft; it was not repeated in a browser.
- **Failed preparation or update in a browser.** Covered by unit tests only.
- **Blocked or interrupted database upgrade** in a real browser.
- **Safari/iOS, installed-PWA mode, physical phones, screen readers, and a real download to disk.** This is a text-only Chromium result: no remote images, attachments, local-model or native-phone claim follows from it.
- **Vercel:** whether `postbuild` output in `public/` is deployed.
