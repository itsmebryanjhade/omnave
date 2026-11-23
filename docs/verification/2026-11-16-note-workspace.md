# Note workspace polish: verification (2026-11-16)

Change: the note card now has a grouped pill toolbar, a footer with live word count, reading time and heading count (`features/desk/noteStats.ts`), a placeholder that teaches `#`, `-` and `Term :: Definition`, and fills the viewport (`min-h-[calc(100vh-220px)]`). The backup panel sits bare inside its "Back up or move" card (`bare` prop), so there is no box inside a box.

## Checks
- `tests/note-polish.test.mjs`: written first and failed (module missing). Now 3/3 pass.
- Full suite: 663 pass. 1 fail, `welcome-light-theme`, which timed out under load (13.8s) and passes on its own.
- `tsc --noEmit` is clean, and eslint `features/desk` is clean.
- Fresh-profile CDP run (imported `.omnave` package, note `…2100`):
  - 1440px: the toolbar is a pill (radius full). The footer shows "6 words · 1 min read · 0 headings" and updates after typing. The backup section border is 0px. The tools open the Quiz and Summary tabs, autosave reaches "Saved on this device", and 2 flashcard drafts are found.
  - 390px: no horizontal overflow, and tabs are 44px. No console problems.
