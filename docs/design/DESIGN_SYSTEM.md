# Omnave Design System and Interaction Guidelines

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

## 1. Brand Identity and Logo Preservation

- **Logo Assets:** Always use the existing Omnave logo and favicon assets (`/icon.png`, `/omnave.png`, `/favicon.ico`). Do not introduce a generated logo, new mascot, or replace the established branding.
- **Brand Purple:** `#6949a8` (hover: `#563b8c`, RGB equivalent: `105, 73, 168`). Primary brand purple is the definitive accent across buttons, active tab indicators, and focus rings. Never substitute with generic purple or indigo.
- **Visual Personality:** Premium, calm, distraction-free study environment with soft surfaces and crisp typography.

## 2. Theme Policy: Light-Only (Dark Mode Deferred)

- **Light Mode Only:** This release and all Study Desk Phase 1 components are strictly light-mode only.
- **Dark Mode Deferred:** Dark mode redesign is explicitly deferred to later phases as documented in the specification.
- **No `dark:` Variants:** Components must avoid unnecessary `dark:` Tailwind variants. Standard canvas and surface colors are light.

## 3. Typography Hierarchy (Poppins)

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

## 4. Color and Surface Tokens (from `app/globals.css`)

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

## 5. Spacing Scale

Authoritative layout spacing tokens from `tailwind.config.ts`:
- **Screen horizontal margin (`screen-x`):** `25px` (padding on mobile and tablet viewport edges).
- **Card internal padding (`card`):** `20px` (standard bento card padding).
- **Section vertical gap (`section`):** `20px` (standard gap between dashboard and workspace sections).
- **Bottom navigation clearance (`nav-clear`):** `120px` (scroll padding ensuring no content is obscured by mobile bottom nav).

## 6. Border Radius Tiers

- **Icon Container (`icon`):** `8px` (`rounded-icon`).
- **Pills and Sub-controls:** `6px` / `8px` (`rounded-md` / `rounded-lg`).
- **Bento Card (`bento`):** `15px` (`rounded-bento` or `rounded-[15px]`) — The primary card radius token.
- **Large Panels & Modals:** `24px` (`rounded-2xl` / `rounded-[24px]`).
- **Canvas Top Curve (`canvas`):** `40px` (`rounded-canvas`).

## 7. Surface & Shadow Rules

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
