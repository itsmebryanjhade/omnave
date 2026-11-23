# Sign-in and sign-up pages: verification (2026-11-16)

## Change
- The floating `AuthModal` is replaced by two pages, **`/login`** and **`/signup`** (`app/login/page.tsx`, `app/signup/page.tsx` → `components/auth/AuthPage.tsx`).
  - `proxy.ts` already treated these two paths as public auth routes and sends signed-in visitors on to the app, so no route rules changed.
  - Both pages render outside the app shell: `WorkspaceShell` lists them as outer routes, so there is no sidebar.
- **Layout:**
  - From 1024px a brand panel sits on the left: logo, a page-specific message, and three floating sample study cards on the cream canvas with tinted glows.
  - The form sits on the right. Phones show the form only, with "← Home" and the logo on top.
- **Form (`components/auth/AuthForm.tsx`)**, design-system tokens only:
  - Real `<label htmlFor>` fields with autofill hints: `name`, `email`, `new-password` or `current-password`, and `one-time-code` on the first code box.
  - A show/hide password toggle (`aria-pressed`, label switches).
  - A live password checklist. Each rule has a screen-reader suffix, "(done)" or "(not yet)".
  - Errors show in a `role="alert"` box.
  - A pill submit button with a spinner.
  - Google is shown honestly as disabled with a "Coming soon" tag.
  - Links: Sign in ↔ Create a free account, "Try it without an account" (`/desk`), Terms and Privacy.
- **Verify step:**
  - "Check your email" with 8 labelled digit boxes; paste fills them.
  - A resend button with a 60s cooldown.
  - "Use a different email" goes back to the form.
- **Behaviour kept from the modal:**
  - `signUp` with `full_name` and `emailRedirectTo /welcome`
  - `verifyOtp` with the synchronous single-flight guard
  - `signInWithPassword`
  - resend with cooldown
  - the same env sanitising
  - the friendly error messages, moved unchanged to `components/auth/authErrors.ts`
- **Changed:** after sign-in or verification, completed accounts go to `/desk` (Home) instead of `/home`. `/home` only redirected to `/desk` anyway.
- **Landing:** every "Create free account" and "Sign in" button now navigates to `/signup` or `/login`. The modal import is gone.
- **Removed:**
  - `components/AuthModal.tsx`
  - `components/ui/GlassInput.tsx`, which only the modal used
  - Both are still in git history.

## Checks
- `tests/auth-pages.test.mjs` was written first and failed 4/4. It now passes 4/4. It checks:
  - routes
  - shell exclusion
  - safeguards, autofill, labels, alert, toggle, links
  - no `/home` and no old styles
  - the landing links and the modal removed
- `tests/auth-modal-otp.test.mjs` now reads the new form. Its single-flight and 8-digit code tests still pass.
- Full suite passes. `tsc` is clean, and eslint on the changed files is clean.
- Fresh signed-out profile at 1440 and 390px, with no form submitted (that would create a real account or send a real sign-in attempt):
  - Landing "Create free account" → `/signup`, with no sidebar.
  - Labels map to their autofill hints: Full name → name, Email → email, Password → new-password.
  - Submit is disabled while empty.
  - Typing "abc": all three rules show "not yet" and submit stays disabled. Typing "abcdefgh1!": all show "done" and submit is enabled.
  - Show password → the input becomes text and the button reads "Hide password".
  - "Sign in" → `/login`, with "Welcome back", no name field, and links to `/signup`, `/desk`, `/terms` and `/privacy`.
  - No overflow and no console problems. One hydration warning appeared only during the first compile of the new routes and did not return on reruns.
  - On phones the Google "Coming soon" tag overlapped the label, so it now sits inline.
- **Not tested:** a real sign-up, the email code step against Supabase, and a real sign-in. All three need real accounts or credentials; the logic for each is unchanged from the modal.

## Full-width layout (follow-up)
- **Problem:** the pages sat in a `max-w-7xl` frame, which left wide empty margins on large screens.
- **Fix:** the frame is removed.
  - The brand panel fills the left side, edge to edge and full height, in a `1.1fr / 1fr` split.
  - Its headline and cards are centred vertically, with a small "Notes · Flashcards · Practice quizzes · Summaries" line at the bottom.
  - From 1280px the headline is `text-5xl`, the cards scale 110% (125% from 1536px), and there are bigger glows plus a third tinted glow.
  - The form column has more side padding on wide screens and is up to `max-w-lg` wide.
- **Checks:**
  - Measured at 1920, 1440 and 1024px. At 1920px the panel spans 16–997px with the form centred in the right half. There is no horizontal overflow at any width.
  - Phones keep the form-only layout.
  - Full suite passes. No console problems.
