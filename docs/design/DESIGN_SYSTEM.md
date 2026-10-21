# Omnave Design System and Interaction Guidelines

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

## 1. Brand Identity and Logo Preservation

- **Brand Assets:** Always use the existing Omnave logo and brand identity (e.g. `/icon.png`). Do not introduce a generated logo, new mascot, or replace the established palette.
- **Visual Personality:** Premium, calm, and distraction-free study environment.

## 2. Responsive Layout and Navigation

- **Navigation Model:** Unified five-item navigation (`Home · Desk · Library · Progress · Profile`).
- **Desktop (md and above):** Uses a floating desktop sidebar positioned with visible margin on all four sides, rounded corners, subtle border, and restrained shadow. Content offsets must avoid overlap and wasted horizontal space.
- **Mobile (< md):** Retains bottom navigation bar with mobile motion, safe-area padding, and minimum 44px touch targets.
- **Workspace Tabs:** Clean desktop tab row and compact mobile tab strip (`Note/Source · Summary · Flashcards · Quiz · Tutor`).

## 3. Accessibility and Focus Visibility

- **Keyboard Operability:** Every interactive element must be reachable and operable via keyboard.
- **Visible Focus:** Apply unambiguous `focus-visible` outline or ring states across all inputs, buttons, tabs, and links. Never suppress focus indicators without providing an accessible alternative.
- **Accessible Touch Targets:** All mobile interactive targets must meet at least 44x44px bounding area.
- **Screen Reader Support:** Accessible labels (`aria-label`, headings, descriptive form labels) are mandatory for all controls, particularly icon-only buttons.

## 4. Motion and Animation Guidelines

- **Personality:** Smooth, responsive micro-animations for tabs, active indicators, and state changes.
- **Reduced Motion:** Honor `prefers-reduced-motion`. When reduced motion is requested, fall back to simple opacity transitions without spatial translations, sliding, or layout shifts.
