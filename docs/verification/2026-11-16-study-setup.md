# Workspace setup after sign-up: verification (2026-11-16)

## Flow
Sign up (`/signup`) → email code (`/signup`, verify step) → **setup (`/welcome`)** → Home (`/desk`).

## Setup (`components/onboarding/SetupFlow.tsx`, `app/welcome/page.tsx`)
Four questions on the cream canvas, with "Step N of 4", a progress bar, Back, and focus moving to each question:
1. **"What should we call you?"** Pre-filled from the sign-up name. Required.
2. **"What are you studying, {name}?"** Five levels (high school, college, graduate, exam prep, self-study) plus an optional course or program.
3. **"Which subjects are you working on?"** Type and press Enter, or tap a suggestion that follows the chosen level. Up to 6 subjects, no duplicates, each removable. The step can be skipped.
4. **"Set a daily goal"** 5, 10, 20 or 30 study actions a day, or "No goal for now". A card review or quiz attempt counts as one.

Finish saves the profile to the account (Supabase `updateUser` with `full_name`, `study_level`, `course`, `subjects`, `daily_goal` and `onboarding_complete: true`) and to this device (`localStorage` key `omnave_study_profile`). A summary then shows what Home will use, with **Go to my Home**.
- If saving fails, a `role="alert"` message appears and nothing is marked complete.
- **Shared model:** `lib/studyProfile.ts` holds the levels, goals, suggestions, `normalizeProfile` (trims, bounds lengths, drops unknown values, de-duplicates subjects), `toAccountMetadata`, and the device read and write.

## Connected to Home
- **Heading:** "What will you study today, {first name}?"
- **Create card:** one chip per subject. Tapping one creates a note titled with that subject and opens it. It uses the existing note creation with a `title`.
- **This week card:** "Today: X of Y" against the daily goal, with a check and "goal met" once reached. This uses the new `todayActivity` in `homeModel.ts`, built on the existing per-day counter.
- Home reads the device copy, because Home is local-first and has no cloud session to read from.
- **Profile → Study setup** (`/welcome`) reopens the flow pre-filled from the account to edit it. To allow that, the onboarding guard no longer pushes completed users off `/welcome`; it used to send them to the retired `/home`.

## Email code
- Unchanged: sign-up sends the 8-digit code and the verify step is the same.
- **New:** if someone signs in before verifying, the error now has a **Send me a code** button. It sends a fresh code and opens the code step instead of leaving them stuck.

## Checks
- `tests/study-setup.test.mjs` was written first and failed. It now passes 8/8. It covers:
  - profile cleaning and limits
  - level-based suggestions
  - the account metadata shape
  - `todayActivity`
  - the setup steps and saves
  - the Home wiring
  - the unverified sign-in recovery
- `local-auth-boundary`: the completed-on-`/welcome` case now expects no redirect, written before the change.
- `welcome-light-theme`: now checks the canvas token.
- Full suite: 721 pass. `tsc` is clean, and eslint on the changed files is clean.
- **Browser** (fresh profile, 1440 and 390px), run with a fake signed-in session cookie and the two Supabase auth calls answered locally. No real account was created or changed, and every other Supabase request was blocked.
  - Home with a saved profile:
    - title "What will you study today, Test?"
    - shortcuts "New note: Biology | New note: Anatomy"
    - goal caption "Today: 0 of 20"
    - the Biology shortcut opened a new note titled "Biology"
  - Setup:
    - the name is pre-filled and Continue stays disabled until a level is chosen
    - suggestions follow the level (Anatomy, Calculus, Psychology…)
    - subjects added: Anatomy, Psychology, Pharmacology
    - goal 20 chosen, then "You're all set, Test"
    - account payload: `{"full_name":"Test Person","study_level":"college","course":"BS Nursing","subjects":["Anatomy","Psychology","Pharmacology"],"daily_goal":20,"onboarding_complete":true}`
    - the device copy matches
    - Go to my Home → `/desk`
  - The phone pass reopened the already-finished setup and re-saved it (the edit path).
  - The only console errors came from other services (uploads, stats) rejecting the fake token.
- **Not tested:** a real sign-up, a real email code or a real sign-in (they need real accounts and email), and the "Send me a code" button against Supabase.
