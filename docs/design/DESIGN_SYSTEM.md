# Omnave Design System and Interaction Guidelines

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

**Revised:** 2026-11-13. Offline capability/state requirements extend the existing visual identity; they do not authorize a theme or navigation redesign.

**Shell direction (2026-11-15):** Section 12 supersedes the canvas colour, card radius, navigation and header rules below for the new shell. Plan: [UX shell redesign](../superpowers/plans/2026-11-15-ux-shell-redesign.md).

**Which sections win (2026-11-16):** Sections 12 to 15 describe what is built today and are the rules for all new and polished screens. Sections 3 to 8 record the old white-canvas look; they are **Retired** wherever they disagree with 12 to 15 and apply only to screens not yet migrated. Section 14 is the reference look (landing, sign-in, setup); section 15 says how the workspace adopts it.

## 1. Brand Identity and Logo Preservation

- **Logo (revised 2026-11-15 at the owner's request):** The app chrome uses the new mark in `components/brand/OmnaveLogo.tsx` (`OmnaveMark`, `OmnaveLogo`; static copy `public/omnave-mark.svg`): two stacked books (purple `#6949a8` at the bottom, rose `#E35D7A` above, each with a white page edge) topped by an orange `#F59E4B` flashcard with a folded corner (`#FDD3A6`) and two white text lines, all slightly turned, next to the lower-case "omnave" wordmark. The card on top says what Omnave does: notes become cards (chosen 2026-11-16 over a hidden-O and a bookmark variant). Geometry lives once in `components/brand/omnaveMark.ts`; `node scripts/render-brand-icons.mjs` re-renders every icon from it: the browser tab uses a transparent, enlarged mark (`/favicon.ico` at 16/32/48 px and `/favicon.svg`, scale 1.12); home-screen icons sit on a dark `#1F1B2E` tile (`/icon.png` 512 px maskable at scale 0.72 so Android's circle crop never cuts it, `/apple-touch-icon.png` 180 px at 0.86); `/omnave.png` is the transparent splash mark. Fills stay saturated so the mark reads at 24 px on white and on the cream canvas. The favicon, install icons, splash and sign-in use the same mark via those rendered files. Do not introduce any other logo or mascot.
- **Brand Purple:** `#6949a8` (hover: `#563b8c`, RGB equivalent: `105, 73, 168`). Primary brand purple is the definitive accent across buttons, active tab indicators, and focus rings. Never substitute with generic purple or indigo.
- **Visual Personality:** Premium, calm, distraction-free study environment with soft surfaces and crisp typography.

## 2. Theme Policy: Light-Only (Dark Mode Deferred)

- **Light Mode Only:** This release and all Study Desk Phase 1 components are strictly light-mode only.
- **Dark Mode Deferred:** Dark mode redesign is explicitly deferred to later phases as documented in the specification.
- **No `dark:` Variants:** Components must avoid unnecessary `dark:` Tailwind variants. Standard canvas and surface colors are light.

## 3. Typography Hierarchy (Poppins) (Retired: see 12 and 14)

Poppins (`var(--font-poppins)`, `sans-serif`) is the mandatory font family across all surfaces:

| Token / Role | Size | Weight | Line Height / Letter Spacing | Purpose / Usage |
|---|---|---|---|---|
| **Eyebrow** | `10px` | Bold (`700`) | `letter-spacing: 0.2em`, uppercase | Overline category tags, tiny section pills |
| **Mini** | `9px` | Bold (`700`) | Normal | XP counters, badge metrics |
| **Caption** | `10px` | Regular (`400`) | Normal | Timestamps, subtle subtext |
| **Nav-link** | `11px` | Bold (`700`) | `letter-spacing: 0.05em` | Card section navigation links |
| **Nav-tab** | `11px` | Medium (`500`) | Normal | Bottom navigation tab labels |
| **Card-sub** | `13px` | Regular (`400`) | `20px` line-height | Card secondary descriptions |
| **Body / Regular** | `14px` | Regular (`400`) | `1.5` line-height | Note content, standard UI body text |
| **Section-title** | `18px` | SemiBold (`600`) | `27px` line-height | Section headers on Home / Desk |
| **Heading 2** | `20px` | Bold (`700`) | `28px` line-height | Card headers, workspace subtitle |
| **Heading 1 / Page Title** | `24px`–`32px` | Bold (`700`) | Tight tracking | Top-level page titles |

## 4. Color and Surface Tokens (from `app/globals.css`) (Retired: see 12)

### Canvas & Surfaces
- `--omnave-canvas`: `#FFFFFF` — Primary application background.
- `--omnave-surface`: `#FFFFFF` — Bento card and panel surface.
- `--omnave-surface-secondary`: `#FFFFFF` — Secondary surface token from `app/globals.css`.
- **Soft Container & Toolbar Fills:** `bg-neutral-50` (`#FAFAFA`) and `bg-neutral-100` (`#F5F5F5`) utility classes are used for secondary container backgrounds, toolbar fills, and segmented control wells.

### Text Tokens
- `--omnave-text-primary`: `#000000` (neutral-900) — Primary high-contrast headings and body text.
- `--omnave-text-secondary`: `#525252` (neutral-600) — Secondary labels, descriptions, subtitles.
- `--omnave-text-muted`: `#808080` (neutral-400) — Placeholder text, inactive tab labels, metadata.

### Borders & Dividers
- `--omnave-border`: `#EBEBEB` — Subtle dividing lines, card borders, tab bar containers.
- `--omnave-border-hover`: `#D8D8D8` — Interactive element hover border state.

### Semantic State Colors
- **Success:** `--omnave-success`: `#047857` (soft fill: `--omnave-success-soft`: `#ECFDF5`, badge dot: `#00d047`).
- **Warning:** `--omnave-warning`: `#B45309` (soft fill: `--omnave-warning-soft`: `#FFFBEB`).
- **Danger:** `--omnave-danger`: `#B91C1C` (soft fill: `--omnave-danger-soft`: `#FEF2F2`).
- **Focus:** `--omnave-focus`: `#86D1FF` (focus ring accent: `#6949a8` with sky glow).
- **Streak / XP Accents:** Streak flame `#F97316`, XP gradient pair `#6949a8` to `#86d1ff`.

## 5. Spacing Scale (Retired: see 13 and 14)

Authoritative layout spacing tokens from `tailwind.config.ts`:
- **Screen horizontal margin (`screen-x`):** `25px` (padding on mobile and tablet viewport edges).
- **Card internal padding (`card`):** `20px` (standard bento card padding).
- **Section vertical gap (`section`):** `20px` (standard gap between dashboard and workspace sections).
- **Bottom navigation clearance (`nav-clear`):** `120px` (scroll padding ensuring no content is obscured by mobile bottom nav).

## 6. Border Radius Tiers (Retired: see 14)

- **Icon Container (`icon`):** `8px` (`rounded-icon`).
- **Pills and Sub-controls:** `6px` / `8px` (`rounded-md` / `rounded-lg`).
- **Bento Card (`bento`):** `15px` (`rounded-bento` or `rounded-[15px]`) — The primary card radius token.
- **Large Panels & Modals:** `24px` (`rounded-2xl` / `rounded-[24px]`).
- **Canvas Top Curve (`canvas`):** `40px` (`rounded-canvas`).

## 7. Surface & Shadow Rules (Retired: see 14)

- **Standard Bento Card Shadow (`shadow-card`):** `0px 10px 10px rgba(0, 0, 0, 0.09)`.
- **Hero Card Shadow (`shadow-card-hero`):** `0px 10px 20px rgba(0, 0, 0, 0.09)`.
- **Bottom Navigation Top Shadow (`shadow-nav-top`):** `0px -4px 10px rgba(0, 0, 0, 0.05)`.
- **Active Navigation Tab Glow (`drop-shadow-nav-active`):** `0px 10px 10px #e9deff`.
- **Glass & Inner Shadows:** `var(--omnave-shadow-glass)` and `var(--omnave-shadow-inner)`.

## 8. Responsive Breakpoints

- **Mobile (< 768px):** Primary focus on touch accessibility, stacked layouts, single-column editors, and fixed bottom navigation.
- **Tablet (768px – 1023px, `md`):** Dual-column capabilities, floating navigation transition.
- **Desktop / Laptop (≥ 1024px, `lg`):** Floating desktop sidebar, expanded workspace sidebars, generous whitespace without excessive line length.
- **Wide Desktop (≥ 1280px, `xl`):** Centered workspace container with maximum width constraint (`max-w-6xl`).

## 9. Accessibility and Touch Target Guidelines

- **Mobile 44×44px Rule:** Every interactive control on mobile must meet the minimum `44×44px` bounding touch box. This strictly includes:
  - Workspace tool tabs
  - Back navigation button
  - Edit / Preview segmented controls
  - Save retry buttons
  - Formatting toolbar controls
- **Visible Focus:** Apply high-contrast `focus-visible:ring-2 focus-visible:ring-[#6949a8]` or `focus-visible:ring-violet-500` with `outline-none` on all clickable controls and inputs. Never suppress focus rings.
- **Screen Readers:** Explicit `role`, `aria-label`, and `aria-live="polite"` feedback for dynamic save status.

## 10. Motion Timing and Reduced-Motion Behavior

- **Master Timing Contract:** All transition animations follow the single source of truth:
  ```ts
  const motionMasterTiming = {
    type: "tween" as const,
    duration: 0.22,
    ease: [0.32, 0.72, 0, 1] as const,
  };
  ```
- **Reduced Motion Fallback:** Check `prefers-reduced-motion`. When reduced motion is requested, suppress all spatial translations (`x`, `y`, `scale`) and rely solely on gentle opacity transitions (`duration: 0.15`) without layout shift.
- **No Spatial Transforms under Reduced Motion:** Interactive controls must apply `motion-reduce:transform-none` and `motion-reduce:transition-none` to any hover scale, translate, or movement so reduced-motion users never receive icon scaling or arrow/plus translation.

## 11. Offline, Generation, and Storage States

- Separate **Saved on this device**, optional **Syncing/Synced**, and **Available offline**. Connectivity alone must not imply an error when local saving works.
- Mark a material available offline only after its content, answer keys, and required assets are saved; show honest download/transfer progress and retry states.
- Keep editing and review available without an installed model. Generation settings distinguish **On this device** from **Cloud** and show only tasks supported by the selected engine. Never silently change the selection.
- Model download/removal and compatibility failures must explain what remains available; removing a model must not resemble deleting the Library.
- Generation displays source sections, quantity, language, resource/credit information, and confirmation. Results are editable drafts with accept/reject controls; regeneration never replaces personal work automatically.
- Expose progress/cancel accessibly, keep the editor responsive during conversion/inference, and retain completed draft items after cancellation/failure.
- For PWA storage, show actionable export/backup and quota guidance without promising permanent browser storage. Installation/offline preparation must have a completion state rather than an indefinite spinner.

## 12. New Shell: Cream Canvas, Tinted Cards, Icon Rail (approved 2026-11-15)

Light theme only. Mockups: https://claude.ai/artifact/P8QcSTkXQpXq3PKToscdHg

### Colour
| Role | Value |
|---|---|
| Canvas | `#F7F3EE` |
| Surface (cards, rail, bar) | `#FFFFFF` |
| Border | `#EDE7DE` |
| Ink (text) | `#1F1B2E` |
| Muted text | `#5B5670` |
| Brand | `#6949a8` (hover `#563b8c`); the only brand colour |

Tool tints (background / ink). Text on a tint uses its ink, never brand purple:
- Notes, cloud AI: `#E9E2F7` / `#4B3485`
- Flashcards: `#FBE3D2` / `#9A4A14`
- Quiz: `#F8D9DE` / `#9C2F45`
- Summary, offline and saved status: `#D8F0E2` / `#1F6B45`
- Import, move, back up: `#DCEFFB` / `#1F5E8C`

### Shape
Main and hero cards 24 px; tiles and rows 18 to 20 px; buttons 14 px; icon wells 10 to 12 px; chips, tabs and status pills fully round. Spacing on 4/8/12/16/24. Cards rely on the border; shadows only on hover lift.

### Type (Poppins)
Page title 28 (phone 24) / 600; card title 20 / 600; section heading 16 / 600; body and note text 16 / 400, line height 1.7; buttons and labels 14 / 500 to 600; captions and nav labels 12 / 500. Nothing below 12 px.

### Navigation
- **Frame (revised 2026-11-23):** from 768 px the whole window is cream; the white sidebar curves (36 px, right side only) into the cream canvas, which is a plain rectangle running to the top, bottom and right edges. The canvas has no rounded corners, so nothing behind it can show through. Phones keep one full-screen cream canvas.
- **Sidebar:** 232 px from 1024 px: logo with wordmark, a full-width New button, links grouped under "Study" (Home, Library) and "You" (Progress, Profile) with visible labels, then an offline-status card and the account (avatar, name, plan or "Sign in"). Between 768 and 1023 px it is an 88 px icon-only column with tooltips and dividers between groups. Every link keeps an `aria-label`, 44 px height and `aria-current="page"` with a lavender active fill.
- **Below 768 px:** 88 px bottom bar, labelled: Home, Library, raised New (56 px circle), Progress, Profile.
- **Top bar and page header:** one slim bar per page filled by the page: back, title, status pill, more menu; search field (opens the command palette), offline pill and account menu on Home.
- Every control keeps a 44 x 44 px target and a visible brand-purple focus ring.

### Icon motion
Cards lift 3 px (200 ms); the flashcards icon flips (500 ms); the cloud-AI sparkle twinkles (2.4 s loop, cloud only); a check draws on saved/offline status. One idea per element, never blocks input. Under `prefers-reduced-motion` all transitions and loops are off and state is shown by shape and text.

### Behavioural principles
One primary action per screen; acknowledge saves and completions immediately and calmly; show real progress only; reassure with persistent "saved on this device" status; short-session options beside full ones; never use guilt, fake urgency or streak-loss threats. Full list in the [shell plan](../superpowers/plans/2026-11-15-ux-shell-redesign.md).

### Honesty rules for the new shell
Status pills and counts (offline ready, saved on this device, due cards, credits, streak) must come from real state or be hidden. The cloud-AI entry always shows its credit cost and is never the default action.


## 13. Dashboard kit (from the Home dashboard, 2026-11-16)

Every tab that shows an overview (Home, Library, Progress, Profile, Settings and later pages) is built from `components/ds/dashboard.tsx`, so spacing, colour and behaviour stay identical. Home (`features/desk/components/DeskLanding.tsx`, `HomeStats.tsx`) is the reference implementation. Do not restyle these pieces locally; if a page needs something new, add it to the kit with a test (`tests/dashboard-kit.test.mjs`).

### Page anatomy (top to bottom)
1. **PageHeader**: context line (date or section), one `h1`, page actions on the right (for example the storage switch). One per page.
2. **Overview** (`StatGrid` of `StatCard`s, optional): two across, four across from 1280 px. At most four numbers. At most one `tinted` card, for the number that asks for action.
3. **Main row** (optional): the primary task on the left (`lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]`), supporting actions in a `Card` on the right.
4. **TableCard**: the page's list, full width, filters in its header.

Sections are 24 px apart (`space-y-6`); cards inside a row 12 to 16 px (`gap-3`, `gap-4`).

### Components
| Component | Use for | Notes |
|---|---|---|
| `PageHeader` | Page title row | `eyebrow` (brand purple, semibold), `title` (balanced), `actions` |
| `Card` | Any panel | White with hairline border; `tone` paints a tool tint without border; optional `title` (h2) and `actions` |
| `StatGrid` / `StatCard` | Overview numbers | `label`, `icon`, `tone`, `value`, `caption`, `action`, `headerAction`, `tinted`, children for a mini chart |
| `ActionTile` / `PlaceholderTile` | Quick actions in a 2 by 2 grid | Button, or link with `href`; placeholder for tools not available here |
| `FilterChips` | Filtering a list | Toggle buttons with `aria-pressed`, 44 px; the active chip is a lavender pill |
| `TableCard` / `TableRow` | Lists of items | `columns` is one grid template (underscores for spaces) shared by headings and rows; phones get a two-line row |
| `Chip`, `IconWell` | Kind labels and icon backgrounds | Always the kind's tone |
| `TONE`, `FOCUS_RING` | Building new kit pieces | Use these, not raw colours |
| `EmptyPreview` | Empty lists and panels | Faded sample of what will appear (decorative, labelled "Example"), heading, one line of help, one action |
| `PILL_PRIMARY`, `PILL_SECONDARY`, `PILL_GHOST`, `PILL_DANGER`, `PILL_LARGE` (`components/ds/buttons.ts`) | Every button | Rounded-full pills, 44 px; add `PILL_LARGE` for a 48 px page-level primary. Use instead of per-file button classes |
| `Segmented` (`components/ds/controls.tsx`) | A short list of exclusive choices (counts, difficulty, style) | One row of pills as a radio group, arrow keys move the choice; an optional hint under each label. Use instead of a native `<select>` |
| `ToggleChip` | Choices that combine (question types) | Pill with `aria-pressed` and a check |
| `Disclosure` | Extra detail (exact text sent, snapshots, skipped lines) | Labelled button with a chevron and `aria-expanded`; closed content is not rendered. Use instead of `<details>` |
| `ChoiceTiles` | Two or three big options (how to make flashcards) | Radio cards with an icon, a title and one line |
| `Studio` | A making flow (flashcards, AI quiz or summary) | Full-width card in its tab: icon, title, close, body, and a sticky action bar at the bottom |

### Tones
`notes` lavender (notes, Home, cloud AI), `cards` peach (flashcards, review, streak), `quiz` rose, `summary` mint (summaries, weekly activity, offline and saved status), `import` sky (documents, import, backup, transfer). A kind keeps its tone on every page. Text on a tint is that tint's ink.

### Rules
- **Real numbers only.** A `StatCard` value comes from stored data; show an honest empty value ("No streak yet", "0") or leave the card out, never a sample number.
- **One primary action per view**, in brand purple. Secondary actions are dark ink buttons inside tinted cards or text links.
- **Accessibility:** every control at least 44 px tall, visible focus ring (`FOCUS_RING`), charts carry a text alternative (`role="img"` with an `aria-label` listing the values), hover motion off under reduced motion.
- **Width:** pages fill the canvas (shared `PAGE_CONTAINER`); forms may keep a narrower reading width inside a `Card`.
- **Copy:** sentence case, plain words, no exclamation marks.

### Example
```tsx
<div className="space-y-6">
  <PageHeader eyebrow="This week" title="Progress" />
  <StatGrid label="Overview">
    <StatCard label="Study actions" icon={<Activity />} tone="summary" value={7} caption="this week" />
  </StatGrid>
  <TableCard label="Sessions" title="Sessions" columns="minmax(0,1fr)_160px" headings={['Set', 'When']}>
    <ul>{rows.map((r) => <li key={r.id}><TableRow href={r.href}>…</TableRow></li>)}</ul>
  </TableCard>
</div>
```

## 14. Brand surfaces: landing, auth and onboarding (2026-11-16)

The landing page (`app/page.tsx`, `components/landing/*`), sign-in and sign-up (`components/auth/*`) and workspace setup (`components/onboarding/SetupFlow.tsx`) share one look: **cream canvas, white rounded panels, tool tints, soft colour glows, pill buttons, and real product UI shown as live previews.** It keeps the colours and type of section 12 and adds the shapes, depth and motion below. Treat these files as the reference implementation.

### Feel
Calm, warm and confident. Show the product doing its job instead of describing it. One clear next step per screen, honest copy, and generous space. Decoration (glows, dot grids, floating chips) is quiet and always `aria-hidden`.

### Colour
Use the section 12 tokens only (`--ux-canvas`, `--ux-surface`, `--ux-border`, `--ux-ink`, `--ux-muted`, `--ux-brand`, tool tints `--ux-{notes,cards,quiz,summary,import}-{bg,ink}`). Never raw hex for UI, except:
- **Promise panel:** the dark panel uses `--ux-ink` as its background, with white text at 75% for body copy.
- **Final sign-up band:** a gradient from `--ux-brand` to `#4f3489`.
- **Status colours:** emerald for correct or saved, amber for warning or out of date, rose for errors and the Again rating, as in the workspace.

### Type (Poppins)
| Role | Size / weight | Where |
|---|---|---|
| Hero headline | 34 to 38 px phone, 56 px tablet, 48 to 54 px desktop / 600, `leading-[1.15–1.18]`, `tracking-tight` | One per page |
| Section title | 30 px, 36 px from 640 / 600, `text-balance` | Each landing section, auth and setup questions |
| Card title | 18 to 20 px / 600 | Feature cards, steps |
| Eyebrow | 14 px / 600 in `--ux-brand`, sentence case | Above section titles ("How it works") |
| Lead | 16 to 18 px / 400, `leading-7`/`leading-8`, `--ux-muted` | Under titles, max about 36rem |
| Small and captions | 12 to 14 px | Never below 12 px, except a tiny chip label at 10 to 11 px inside a decorative preview |

Use `text-balance` on every multi-line title so no single word is left alone on the last line.

### Shape
- **Big panels** (hero demo, promise panel, install, final band, auth brand panel): `rounded-[36px]` (32 to 36 px).
- **Cards and tiles:** `rounded-3xl` (24 px).
- **Inner pieces** (inputs, option rows, preview cards): `rounded-2xl` (16 px).
- **Buttons, chips, tabs, badges, progress bars:** `rounded-full`.
- **Device frames:** 44 to 48 px.

### Pill buttons
| Kind | Look | Height |
|---|---|---|
| Primary | `bg-[var(--ux-brand)]`, white text, `hover:bg-[var(--ux-brand-hover)]` | `min-h-[48px]`; 52 px on auth and the final band; 44 px in the nav |
| Secondary | White with `border-[var(--ux-border)]`, ink text | Same as primary |
| Ghost | No fill, muted text, hover fills canvas | 44 px |
| On a dark or brand panel | White button with brand text, plus an outline button with `border-white/40` | 52 px |

- One primary per view. A trailing arrow icon on forward actions ("Create free account →").
- Disabled is `opacity-50` with `cursor-not-allowed`; loading swaps the label for a spinner and a present-tense label ("Signing in…").

### Depth
Panels sit on the border, not on shadows. Shadows appear only on things that float or are being shown off, always tinted with the ink colour:
- Floating chips: `shadow-[0_12px_30px_rgba(40,28,70,0.10)]`
- Lifted card on hover: `shadow-[0_16px_40px_rgba(40,28,70,0.10)]`
- Menus and popovers: `shadow-[0_18px_40px_rgba(40,28,70,0.16)]`
- Hero demo and showcase panels: `shadow-[0_24px_60px_rgba(40,28,70,0.14)]`

### Glow and dot grid
The background treatment for hero areas and showcase panels:
- **Dot grid:** `[background-image:radial-gradient(var(--ux-border)_1.2px,transparent_1.2px)] [background-size:22px_22px]`, faded out with a radial `mask-image`. Use 18 to 20 px dots inside cards.
- **Glows:** two to four tool-tint circles (`h-72` to `h-[28rem]`, `rounded-full`, `blur-3xl`, sometimes `opacity-60/70`) placed half off the edges. Add `landing-float` so they drift slowly, with negative `animation-delay`s so they don't move in sync.
- **Placement:** wrap in a `relative isolate overflow-hidden` parent with the glows at `-z-10`, all `aria-hidden`. Glows never sit behind body text at full strength.

### Live previews
Show features as small, faithful pieces of real Omnave UI with sample content, not as icons with text:
- **Interactive demo:** `LiveDemo.tsx`, with tabs and real card flip, rating and a quiz answer.
- **Sliding rows:** `FeatureMarquee.tsx`.
- **Step pictures:** `HowItWorks.tsx`.
- **Feature card previews:** `Features.tsx`.
- **Promise pictures:** `Control.tsx`.

Rules:
- Previews use the same tokens, tints and shapes as the app, so they double as a style guide for the workspace.
- The demo is labelled **Sample**.
- Content is believable study material (cells, photosynthesis, chemical bonds). Nothing claims features the app does not have.
- Decorative previews are `aria-hidden`; an interactive one gets proper roles (`tablist`, buttons, `aria-live` feedback).

### Floating chips
Small white pills with a tinted icon well and a few words ("3-day streak", "Correct!", "Mitochondria"), placed half over the edge of a panel with a slight rotation. They pop in with a spring on view and then drift with `landing-float`. Hidden below 640 px (`hidden sm:flex`); always `aria-hidden`.

### Motion
| Pattern | How | Where |
|---|---|---|
| Section reveal | Fade up 16 to 24 px once on scroll (`whileInView`, `viewport={{ once: true }}`) | Landing sections, cards in sequence (0.08 to 0.12 s apart) |
| Drift | `.landing-float` (9 s ease-in-out loop, in `app/globals.css`) | Glows, floating chips |
| Marquee | `.landing-marquee` (two copies, `--marquee-duration`, `.landing-marquee-reverse`, `.landing-marquee-mask` edge fade), paused on hover | Feature rows |
| Rotating word | `AnimatePresence` slide-up of one tinted word every 2.4 s; screen readers get the full sentence in `sr-only` | Hero headline |
| Auto-advance | Tabs or steps advance every 5.5 to 6 s and stop for good once the visitor interacts; a thin progress bar shows the timer | Demo tabs, How it works |
| Shared highlight | `layoutId` pill that slides between links | Landing nav current section |
| Expand | Animate `grid-template-rows` 0fr → 1fr | FAQ answers, step text |
| Loading splash | `components/BootSplash.tsx`: in the first HTML but invisible for 800 ms; only a slow first load sees it. The mark builds (purple, rose, then the flashcard drops), breathes, with a sliding brand bar; held at least 600 ms, fades 300 ms; gives up after 15 s. Readiness is stored on `<html data-boot-splash>` so a re-created element never restarts. Fast loads show page skeletons instead | First page load only, never on in-app navigation |

- **Reduced motion is required, not optional.** Read `useReducedMotion()`. Under reduce: no entrance offsets, no loops, no auto-advance, no layout pills, and marquees become still and scrollable by hand. The CSS classes switch off under `prefers-reduced-motion`.
- **Server-safe first frames:** the server cannot know the motion setting or the device, so render the same first frame everywhere and adjust in an effect or by duration. A mismatch here caused hydration errors before.

### Layout
- **Containers:** landing sections use `max-w-6xl` with `px-5 sm:px-8`; the hero uses `max-w-7xl`; reading text stays within about 36rem.
- **Section rhythm:** `py-20 sm:py-24`, centred eyebrow, title and lead, then content `mt-10` to `mt-12`.
- **Full-screen pages fill the window.** Auth is a brand panel plus a form in a `1.1fr / 1fr` split from 1024 px, with no outer max width. Setup is a centred `max-w-3xl` column on the cream canvas.
- **Phones:** one column, buttons full width (`flex-col sm:flex-row`), decoration hidden or reduced, menus open as panels, and every target at least 44 px.

### Forms (auth, setup)
- **Labels:** a visible `<label htmlFor>` above each 52 px `rounded-2xl` field; focus turns the border brand and adds a 4 px `--ux-notes-bg` ring.
- **Autofill:** correct `autoComplete` on every field (`name`, `email`, `new-password`, `current-password`, `one-time-code`).
- **Checklists:** live rules in a list, with a check and "(done)" or "(not yet)" for screen readers.
- **Errors:** `role="alert"` in a rose box, saying what happened and what to do; offer the fix inline when there is one ("Send me a code").
- **Choices:** option cards and chips are buttons with `aria-pressed`. Steps show "Step N of 4", a `role="progressbar"` and Back, and focus moves to each new question.

### Copy
Sentence case, short, no exclamation marks in system copy (the quiz's "Correct!" is feedback, not chrome). Lead with what the person gets. Only claim what works today ([product rules](../product/PRODUCT_RULES.md)): no invented user counts or testimonials, no automatic generation, no unbuilt features. The site is account first: every call to action leads to sign-up or sign-in.

## 15. Bringing the workspace in line (next pass)

The workspace (Home, Library, Progress, Profile, Settings, and the note, quiz, flashcard and summary tools) already uses the section 12 colours and the section 13 kit. To match section 14, polish it toward these points without changing behaviour:

**Progress (2026-11-23):** the shared kit is done: pill buttons in `components/ds/buttons.ts`, brand eyebrow and balanced titles in `PageHeader`, 24 px tiles, lavender active chips and `EmptyPreview`. **Home is done** (white pill on the peach review card, header glow plus a dot grid from 768 px, example preview for an empty Recent list, cards rise in with `.ds-rise`). **Library is done** (pills across the Library and its backup and transfer panels, an example preview when the Library is empty, "Back up or move" as two matching halves with Send and Fetch on their own full-width row when open). **The note workspace is done** (one-row Attached sources card, the title on its own full-width row, white pills on every study tool card, an example preview on the empty Flashcards tab). **Study tools and generation are done** (the column only holds buttons; Make flashcards, Generate quiz and Generate summary open full width in their own tab in a `Studio`, with no native menus or `<details>` anywhere in the flows). **Flashcard sets and quizzes are done** (Regenerate selected content sits in the tinted header; Attached sources shows only while editing, never during a review or an attempt). **Progress is done** (example chart when empty, counts on the 7-day bars, the same rise-in as Home), and the upload preview uses the shared pills. **Regenerate selected content is done** (choosing and reviewing both open in a `Studio`: numbered steps, a selectable grid of items, the cost button in the sticky bar, and each replacement shown beside what it replaces). No square buttons remain in the workspace; `tests/workspace-alignment.test.mjs` passes in full.

1. **Buttons become pills.** Replace the remaining `rounded-[14px]` and `rounded-xl` buttons (for example in `components/ds/dashboard.tsx` `PRIMARY` styles, `DeskLanding.tsx`, `HomeStats.tsx`) with `rounded-full`. Keep 44 px height in dense areas and 48 px for page-level primaries.
2. **Cards:** `rounded-3xl` everywhere, border not shadow; hover lift (`-translate-y-1` plus the hover shadow) only on clickable cards.
3. **Headers:** page titles keep one `h1`; add the brand eyebrow treatment where a page has a section label, and `text-balance` on titles.
4. **Empty states become previews.** Instead of an icon and a sentence, show a small sample of what will appear (a ghost flashcard, a faded chart) with the one action that fills it, labelled as an example.
5. **A little depth on Home:** a faint dot grid or a single tint glow behind the Home header area, `aria-hidden`, never behind lists or editors. Editors and study screens stay plain for focus.
6. **Motion:** reuse the section 14 patterns (section reveal for dashboard cards, shared highlight for tabs and filter chips) with the same reduced-motion rules; nothing loops inside study tools.
7. **Floating chips are for brand pages only.** Do not add decorative floating elements inside the workspace; real status pills (saved, offline) are enough.

When a pattern is needed in two places, add it to `components/ds/` (or a shared landing helper) with a test instead of copying classes.
