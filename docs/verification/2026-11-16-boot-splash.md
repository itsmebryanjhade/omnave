# Loading splash: verification (2026-11-16)

## Change
- **Old splash removed:** `components/SplashScreen.tsx` showed the old `/omnave.png` on white for a fixed 1.5 s on every load, even fast ones, and only after the JavaScript had loaded.
- **New splash:** `components/BootSplash.tsx`, rendered once in `app/layout.tsx`. Timing rules live in `lib/bootSplash.ts`, styles in `app/globals.css` under "Loading splash".
- **How it shows:** it is part of the first HTML, so it can appear before any JavaScript runs. CSS keeps it invisible for **800 ms** (`--boot-splash-delay`), then fades it in.
- **How it leaves:** when the app has hydrated, `splashExitWait(performance.now())` decides what happens:
  - ready before 800 ms: removed without ever showing, and the page's own skeletons appear
  - otherwise: held until it has been on screen **600 ms**, then a 300 ms fade
- **Safe dismissal:** readiness is written to `<html data-boot-splash="leaving|done">`, outside React, so a splash element that React re-creates during loading is hidden immediately and never restarts its delay. This was found during verification: the splash reappeared once on `/desk`.
- **Fallback:** if the app never starts, the splash fades out by itself after 15 s.
- **Motion:**
  - the purple book, rose book and orange flashcard drop in one after another (160 ms apart, slight overshoot)
  - the mark then breathes (scale 1.045, 1.8 s)
  - a brand-coloured bar slides along a track
  - the background is the cream canvas
- **Reduced motion:** nothing inside moves; the mark shows whole and the bar is static. The whole splash may still fade.
- **Decorative:** `aria-hidden`; page loading states remain the accessible signal.

## Checks
- `tests/boot-splash.test.mjs` was written first and failed (module missing). It now passes 4/4. It covers:
  - the exit timing: 300 and 799 ms → 0, 900 ms → 500 ms, 4000 ms → 0
  - the server-rendered markup and its delay variable
  - the CSS fade-in, drop, reduced motion, `html[data-boot-splash]` rules and 15 s give-up
  - the layout using it, with the old splash removed
- Full suite passes. `tsc` is clean.
- **Real splash CSS on a page with a controlled ready moment:**
  - ready at 300 ms: max opacity 0.00, never visible, removed at 399 ms
  - ready at 1500 ms: visible from 859 to 1790 ms, gone at 1845 ms
  - never ready: visible from 848 ms and still showing at 3 s (gives up at 15 s)
- **App on the dev server**, sampled every 50 ms:
  - warm reloads of `/desk` and `/` stay at opacity 0 until about 1 s, show because the dev server takes 1.6 to 2 s to start, then fade and are removed (`/desk` at 2067 ms, `/` at 2266 ms), with no reappearing
  - reduced motion: no animations on the mark or pieces, pieces fully shown
  - screenshots show the build-up (two books, then the card dropping in)
  - no console errors
- **Not measured:** a production build. Its faster start-up is what keeps typical reloads under 800 ms, so they see no splash. Building would have disturbed the running dev server.
