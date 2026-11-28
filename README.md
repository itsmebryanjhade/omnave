<div align="center">

<img src="public/omnave-mark.svg" alt="Omnave logo" width="88" height="88" />

# Omnave

### Turn your notes into flashcards that stick.

Write or import your notes. Omnave helps you turn them into flashcards, practice quizzes and summaries,<br />
then keeps you reviewing until it sticks. Free to start, saved on your device, and nothing is generated unless you ask.

[**Open Omnave →**](https://omnave.sanx.dev) &nbsp;·&nbsp; [Features](#features) &nbsp;·&nbsp; [Getting started](#getting-started) &nbsp;·&nbsp; [How it's built](#tech-stack)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3FCF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-works_offline-6949A8)

<br />

<img src="docs/readme/landing.jpg" alt="The Omnave landing page: Turn your notes into flashcards that stick" width="900" />

</div>

---

## Why Omnave

Most study apps generate everything for you and hope it sticks. Omnave starts from your own notes and keeps you in charge.

> **You stay in control. Omnave removes the repetitive work.**

| | |
|---|---|
| 🎛️ **Nothing generated unless you ask** | Writing, importing and organizing never call an AI or spend credits. Every AI draft is something you request, review and accept. |
| 💾 **Saved on your device first** | Notes, cards, quizzes and progress live in your browser's local library and keep working offline. The cloud is optional. |
| ✍️ **Your work is complete work** | A note or deck you write yourself is a finished study tool, not an input waiting for AI. |
| 🔎 **Every draft shows its source** | AI cards and quizzes link back to the exact note revision they came from, so you can check them. |
| 📦 **Your materials move with you** | Export a study package on one device, import or transfer it on another. |

---

## Features

<table>
<tr>
<td width="50%" valign="top">

### 🏠 A home base for studying
Pick up where you left off, see what's ready to review, your streak and this week's study actions, and start something new in one tap.

</td>
<td width="50%" valign="top">

<img src="docs/readme/home.jpg" alt="Omnave Home: stats, continue where you left off, quick create and recent items" />

</td>
</tr>
<tr>
<td width="50%" valign="top">

<img src="docs/readme/note.jpg" alt="The note workspace with the editor and study tools" />

</td>
<td width="50%" valign="top">

### 📝 Notes that keep up
A clean Markdown editor with autosave, preview and formatting tools. Import **PDF, Word, PowerPoint, Excel, EPUB, RTF, CSV, text or Markdown** and work in an editable copy; your original is kept unchanged.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🃏 Flashcards your way
Make cards **free and offline** from `Term :: Definition` lines, two-column tables and passages you pick for a cloze, or **write them with AI** from the sources you choose. Review every card before anything is saved, then flip through them and rate each one Again, Hard, Good or Easy.

</td>
<td width="50%" valign="top">

<img src="docs/readme/flashcards.jpg" alt="Make flashcards: reviewing drafted cards before creating a set" />

</td>
</tr>
</table>

**And there's more:**

- ❓ **Practice quizzes:** multiple choice, true or false, and short answer. Write your own or generate a draft with AI, then take the quiz with instant feedback.
- 📄 **Summaries:** write them in your own words, or ask AI for a concise, detailed, outline or custom-format draft.
- 🔁 **Regenerate only what you choose:** pick specific cards, questions or a passage, compare each replacement with the original, and apply only what you approve.
- 📈 **Progress:** study actions per day, how you rated your cards, quiz scores and streaks, all from real study activity.
- 🔐 **Accounts:** sign in with **Google**, or with email and a 6-digit verification code. Cloud AI uses a visible monthly credit allowance.
- 📱 **Works everywhere:** installable as an app (PWA), keeps working offline, and is built mobile-first.

<div align="center">
<img src="docs/readme/phone.jpg" alt="Omnave Home on a phone" width="260" />
</div>

---

## How it works

```
  1. Write or import                  2. Make study tools                 3. Review until it sticks
 ┌────────────────────────────┐      ┌────────────────────────────┐      ┌────────────────────────────┐
 │ Notes, PDFs, slides,       │ ───▶ │ Flashcards, quizzes and    │ ───▶ │ Card reviews with ratings, │
 │ docs: saved on device      │      │ summaries: by hand, from   │      │ quizzes with feedback and  │
 │ as editable Markdown       │      │ templates, or with AI      │      │ progress you can see       │
 └────────────────────────────┘      └────────────────────────────┘      └────────────────────────────┘
```

---

## Tech stack

| Layer | Technology |
|---|---|
| App framework | [Next.js 16](https://nextjs.org) (App Router, route handlers, proxy) with [React 19](https://react.dev) and TypeScript |
| Styling | [Tailwind CSS 4](https://tailwindcss.com), a shared design-system kit (`components/ds`), [Lucide](https://lucide.dev) icons and Framer Motion |
| Local library | IndexedDB on the device: notes, cards, quizzes, summaries, sources, drafts and study activity |
| Accounts and cloud data | [Supabase](https://supabase.com): Auth (email code and Google), Postgres with row-level security, and Storage |
| Cloud AI | Gemini and Groq through a provider-agnostic engine (`lib/ai-engine.ts`), with an optional OpenAI fallback for Pro |
| Background jobs | [Inngest](https://www.inngest.com) for document conversion |
| Offline | Service worker plus a generated offline asset manifest (`scripts/build-offline-manifest.mjs`) |
| Email | Supabase Auth over custom SMTP (Resend) |
| Hosting | [Vercel](https://vercel.com) |

---

## Getting started

### Prerequisites

- **Node.js 20.9 or newer** and npm
- A **[Supabase](https://supabase.com)** project (free tier is fine)
- Optional: API keys for **Gemini** and/or **Groq** to use cloud AI drafts

### 1. Clone and install

```bash
git clone https://github.com/itsmebryanjhade/omnave.git
cd omnave
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root. It is git-ignored, so never commit real keys.

```bash
# Required: Supabase (Project Settings → API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # server only, never expose to the browser

# Optional: cloud AI drafts
GEMINI_API_KEY=
GROQ_API_KEY=
OPENAI_API_KEY=                 # paid fallback, used only when AI_ALLOW_PAID_FALLBACK=true
AI_ALLOW_PAID_FALLBACK=false
AI_ENGINE_ENABLED=true          # set to false to switch cloud AI off entirely

# Optional
NEXT_PUBLIC_EMAIL_OTP_LENGTH=6  # must match Supabase's "Email OTP Length" (6–10)
CRON_SECRET=                    # protects the scheduled /api/transfers/sweep clean-up
```

Without any AI keys the app still works fully: notes, imports, hand-made and template flashcards, quizzes, summaries, review and progress.

### 3. Set up the database

Apply the migrations in `supabase/migrations` to your project with the Supabase CLI (installed as a dev dependency):

```bash
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase db push
```

### 4. Configure Supabase Auth

In the Supabase dashboard:

1. **Authentication → Sign In / Providers → Email:** turn on **Confirm email** and set **Email OTP Length** to `6`.
2. **Authentication → Emails → Templates → Confirm signup:** include `{{ .Token }}` so the email contains the code.
3. **Authentication → Emails → SMTP Settings:** add a custom SMTP sender (for example Resend). The built-in sender is for testing only.
4. **Authentication → Sign In / Providers → Google** (optional): add your Google OAuth client ID and secret. In Google Cloud, set the redirect URI to `https://<your-project>.supabase.co/auth/v1/callback`.
5. **Authentication → URL Configuration:** set the Site URL and add `http://localhost:3000/**` (plus your production URL) to the Redirect URLs.

### 5. Run it

```bash
npm run dev
```

Open **http://localhost:3000**. You can start studying right away without an account; sign in when you want cloud AI or transfers.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server on port 3000 |
| `npm run build` | Production build, then generate the offline asset manifest |
| `npm start` | Serve the production build |
| `npm test` | Run the test suite (Node's built-in test runner, 800+ tests) |
| `npm run lint` | Lint with ESLint |

---

## Project structure

```
omnave/
├── app/                    # Next.js routes: landing, auth, desk, library, progress, profile, settings, API
│   ├── desk/               #   Home, the local Library and the study workspace
│   ├── auth/callback/      #   Google sign-in return route
│   └── api/                #   Route handlers: AI drafts, uploads, transfers, quizzes, flashcards…
├── components/
│   ├── ds/                 # Design-system kit: buttons, cards, controls, skeletons
│   ├── auth/  landing/  navigation/  layout/  brand/
├── features/desk/          # Study Desk feature: components, storage, generation, imports, transfers
├── lib/                    # AI engine, auth helpers, navigation, offline status
├── supabase/migrations/    # Postgres schema with row-level security
├── tests/                  # Unit, contract and UI tests (node:test)
├── docs/                   # Product rules, design system, engineering rules, verification records
└── public/                 # Icons, manifest, service worker
```

---

## Deployment

Omnave deploys to **Vercel**: every push to `main` goes to production.

1. Import the repository into Vercel (framework preset: Next.js).
2. Add the same environment variables as in `.env.local` to the Vercel project.
3. Apply the database migrations to your production Supabase project before deploying code that needs them.
4. Add your production domain to Supabase **URL Configuration** and, if you use Google sign-in, to the Google OAuth client's **Authorized JavaScript origins**.

---

## Documentation

- [Product rules](docs/product/PRODUCT_RULES.md): the product promise, user-control rules and terminology
- [Design system](docs/design/DESIGN_SYSTEM.md): colors, components, layout, motion and accessibility
- [Engineering rules](docs/engineering/ENGINEERING_RULES.md): security, migrations, testing and conventions
- [Study Desk specification](docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md): the architecture

---

<div align="center">

<img src="public/omnave-mark.svg" alt="" width="40" height="40" />

**Omnave**: study smarter with your own notes.

[omnave.sanx.dev](https://omnave.sanx.dev)

© 2026 Omnave. All rights reserved.

</div>
