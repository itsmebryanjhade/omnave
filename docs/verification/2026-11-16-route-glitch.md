# Tab switch glitch: verification (2026-11-16)

## Cause
`app/template.tsx` wrapped every page in `AnimatePresence mode="popLayout"`, which gave each page an exit animation. Pages in the Home/Desk/Library group also slid 20px. When switching tabs, the old page kept fading out on top of the new page fading in. The same frames showed both pages' headings, text and cards for about 250ms.

Measured by sampling the DOM every 40ms after a sidebar click (fresh profile, 1440px, routes warmed up):
- Library → Home: 4 `<main>` elements for about 250ms, with the old page fading 0.98 → 0.02 while the new one went 0 → 1.
- Every switch: the new page started at opacity 0.18–0.20, a near-blank flash.

## Fix
`app/template.tsx` now renders a single `motion.main`.
- It is still keyed on the rendered route, so the offline shell still mounts once.
- New page: a short fade from 0.6 to 1 over 120ms. With reduced motion, no animation.
- No `AnimatePresence`, no exit animation, no slide.
- `useNavigation` is no longer used by the template. The provider is left in place.

## Checks
- `workspace-shell.test.mjs`: the old test that required the `/desk` slide group is replaced with "no AnimatePresence, popLayout or exit; no y offset; reduced motion respected". It failed before the fix and passes after. The test that keys on the rendered route is kept.
- Full suite: 680 pass, 0 fail. `tsc` is clean and eslint is clean.
- Same DOM sampling after the fix, on Home → Progress → Library → Home → Progress:
  - At most 2 `<main>` at any time: the shell's and the page's. The old and new pages never overlap.
  - Each new page starts at 0.6 opacity and is fully shown within about 100ms.
- **Still there:** Home and Library show an empty frame for about 50ms while they read local data on arrival.
- **Not tested here:** Profile and Settings, which need a signed-in account and so redirect in a fresh profile. They use the same template.
