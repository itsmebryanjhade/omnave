// Omnave pill buttons, the landing look (docs/design/DESIGN_SYSTEM.md section 14, "Pill buttons").
// Use these instead of per-file button classes. One PILL_PRIMARY per view.
// 44 px tall by default (dense areas, panels); add PILL_LARGE for a page-level primary (48 px).

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const BASE = `inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

/** The one main action of a view: brand purple. */
export const PILL_PRIMARY = `${BASE} bg-[var(--ux-brand)] text-white hover:bg-[var(--ux-brand-hover)]`;

/** Other actions: white with a hairline border. */
export const PILL_SECONDARY = `${BASE} border border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)]`;

/** Quiet actions (Back, Cancel, Skip): no fill until hover. */
export const PILL_GHOST = `${BASE} text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)]`;

/** Destructive actions that are not the main action: red text, red tint on hover. */
export const PILL_DANGER = `${BASE} text-red-700 hover:bg-red-50`;

/** Add to a pill for a page-level primary: 48 px tall, larger text. */
export const PILL_LARGE = 'min-h-[48px] px-6 text-base';
