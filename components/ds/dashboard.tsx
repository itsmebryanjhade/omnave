import React from 'react';
import Link from 'next/link';

// Omnave dashboard kit: the building blocks of the Home dashboard, shared so every tab looks and behaves the same.
// Rules and examples: docs/design/DESIGN_SYSTEM.md section 13.

export type Tone = 'notes' | 'cards' | 'quiz' | 'summary' | 'import';

/** One tint per tool: background plus its darker ink (text on a tint always uses that ink). */
export const TONE: Record<Tone, string> = {
  notes: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]',
  cards: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',
  quiz: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]',
  summary: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]',
  import: 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]',
};

export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const SURFACE = 'rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)]';

/** Page title row: date or context line, one h1, and page-level actions on the right. */
export function PageHeader({ eyebrow, title, actions }: { eyebrow?: React.ReactNode; title: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 text-left">
      <div className="space-y-1">
        {/* Brand eyebrow and balanced title, as on the landing page (DESIGN_SYSTEM.md section 14). */}
        {eyebrow && <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">{eyebrow}</p>}
        <h1 className="m-0 text-balance text-3xl font-semibold tracking-tight">{title}</h1>
      </div>
      {actions}
    </header>
  );
}

/** A panel. White with a hairline border by default; a tool tint (no border) when `tone` is set. */
export function Card({ tone, title, actions, className = '', children, ...rest }: {
  tone?: Tone; title?: React.ReactNode; actions?: React.ReactNode; className?: string; children?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  const look = tone ? `rounded-3xl ${TONE[tone]}` : SURFACE;
  return (
    <section className={`${look} p-5 ${className}`} {...rest}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {title && <h2 className="m-0 text-base font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function IconWell({ tone, size = 'sm', children }: { tone: Tone | 'white'; size?: 'sm' | 'md'; children: React.ReactNode }) {
  const box = size === 'md' ? 'h-9 w-9 rounded-xl' : 'h-8 w-8 rounded-xl';
  return <span className={`flex shrink-0 items-center justify-center ${box} ${tone === 'white' ? 'bg-white' : TONE[tone]}`}>{children}</span>;
}

/** Small tinted label, e.g. the type of an item in a table. */
export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[tone]}`}>{children}</span>;
}

/** The overview strip: two across, four across from 1280 px. */
export function StatGrid({ label, children }: { label: string; children: React.ReactNode }) {
  return <section aria-label={label} className="grid grid-cols-2 gap-3 text-[var(--ux-ink)] xl:grid-cols-4">{children}</section>;
}

/** One number with its label. `tinted` paints the whole card in the tone (use for the one card that asks for action). */
export function StatCard({ label, icon, tone, value, caption, action, headerAction, tinted = false, children }: {
  label: React.ReactNode; icon: React.ReactNode; tone: Tone; value: React.ReactNode; caption?: React.ReactNode;
  action?: React.ReactNode; headerAction?: React.ReactNode; tinted?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className={`flex min-h-[132px] min-w-0 flex-col justify-between gap-3 rounded-3xl p-4 sm:p-5 ${tinted ? TONE[tone] : 'border border-[var(--ux-border)] bg-[var(--ux-surface)]'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`flex items-center gap-2 text-sm font-medium ${tinted ? '' : 'text-[var(--ux-muted)]'}`}>
          <IconWell tone={tinted ? 'white' : tone}>{icon}</IconWell>
          <span>{label}</span>
        </span>
        {headerAction}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <p className="m-0 text-3xl font-semibold">{value}</p>
          {caption && <p className={`m-0 line-clamp-2 text-xs ${tinted ? '' : 'text-[var(--ux-muted)]'}`}>{caption}</p>}
        </div>
        {action}
        {children}
      </div>
    </div>
  );
}

const TILE =
  // Phones: icon above the label so two tiles fit side by side; from 640 px icon and label share a row.
  `group relative flex min-h-[64px] w-full flex-col items-start gap-2 rounded-3xl px-3 py-3 text-left text-sm font-semibold leading-snug sm:flex-row sm:items-center sm:gap-3 sm:py-2 transition-transform duration-200 hover:-translate-y-0.5 ${FOCUS_RING} focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60`;

/** A quick action: tinted tile with an icon and a label. A button, or a link when `href` is given. */
export function ActionTile({ tone, icon, label, extra, href, onClick, disabled }: {
  tone: Tone; icon: React.ReactNode; label: string; extra?: React.ReactNode; href?: string; onClick?: () => void; disabled?: boolean;
}) {
  const face = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white transition-transform group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">{icon}</span>
      <span className="flex items-center gap-1.5">{label}{extra}</span>
    </>
  );
  return href
    ? <Link href={href} className={`${TILE} ${TONE[tone]}`}>{face}</Link>
    : <button type="button" onClick={onClick} disabled={disabled} className={`${TILE} ${TONE[tone]}`}>{face}</button>;
}

/** A placeholder tile for a tool that is not available here yet. */
export function PlaceholderTile({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="flex min-h-[64px] cursor-not-allowed items-center gap-3 rounded-3xl border border-dashed border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-[var(--ux-muted)]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ux-canvas)]">{icon}</span>
      <span className="text-sm font-medium">{label}</span>
    </span>
  );
}

/**
 * An empty state that shows what will appear: a faded sample (`children`, decorative and labelled "Example"),
 * a short heading, one line of help and the one action that fills the space. Sits inside a Card or TableCard.
 */
export function EmptyPreview({ title, text, action, children }: {
  title: React.ReactNode; text?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-8 text-center">
      <div aria-hidden="true" className="pointer-events-none relative w-full max-w-sm select-none">
        <span className="absolute -top-2.5 right-3 z-10 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ux-muted)]">Example</span>
        <div className="opacity-60 [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]">{children}</div>
      </div>
      <div className="max-w-sm space-y-1">
        <p className="m-0 text-base font-semibold text-[var(--ux-ink)]">{title}</p>
        {text && <p className="m-0 text-sm leading-6 text-[var(--ux-muted)]">{text}</p>}
      </div>
      {action}
    </div>
  );
}

/** Toggle buttons that filter a list. */
export function FilterChips<K extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { key: K; label: string }[]; value: K; onChange: (key: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          onClick={() => onChange(option.key)}
          className={`flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors motion-reduce:transition-none ${FOCUS_RING} ${
            value === option.key ? 'bg-[var(--ux-notes-bg)] font-semibold text-[var(--ux-notes-ink)]' : 'text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)]'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A list in a card: title, toolbar (filters) and actions in the header, column headings from 768 px, then rows.
 * `columns` is a CSS grid template with underscores for spaces, e.g. "minmax(0,1fr)_140px_160px_24px"; rows reuse it.
 */
export function TableCard({ label, title, toolbar, actions, columns, headings, children }: {
  label: string; title: React.ReactNode; toolbar?: React.ReactNode; actions?: React.ReactNode;
  columns: string; headings?: readonly string[]; children: React.ReactNode;
}) {
  return (
    <section
      aria-label={label}
      style={{ '--table-columns': columns.replaceAll('_', ' ') } as React.CSSProperties}
      className={`scroll-mt-6 overflow-hidden ${SURFACE}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ux-border)] px-5 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h2 className="m-0 text-base font-semibold">{title}</h2>
          {toolbar}
        </div>
        {actions}
      </div>
      {headings && (
        <div aria-hidden="true" className="hidden gap-4 px-5 pb-1 pt-3 text-xs font-medium text-[var(--ux-muted)] md:grid md:grid-cols-[var(--table-columns)]">
          {headings.map((heading, index) => <span key={`${heading}-${index}`}>{heading}</span>)}
        </div>
      )}
      {children}
    </section>
  );
}

const ROW = 'flex min-h-[60px] items-center gap-3 border-t border-[var(--ux-border)] px-5 py-2 md:grid md:grid-cols-[var(--table-columns)] md:gap-4';

/**
 * One row of a TableCard, laid out on the card's columns from 768 px. A link with `href`, a button with `onClick`
 * (`tone="danger"` for destructive actions), otherwise plain text.
 */
export function TableRow({ href, onNavigate, prefetch, onClick, disabled, tone, children }: {
  href?: string; onNavigate?: (event: { preventDefault: () => void }) => void; prefetch?: boolean;
  onClick?: () => void; disabled?: boolean; tone?: 'danger'; children: React.ReactNode;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`group ${ROW} w-full text-left disabled:cursor-not-allowed disabled:opacity-60 ${tone === 'danger' ? 'hover:bg-red-50' : 'hover:bg-[var(--ux-canvas)]'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ux-brand)]`}
      >
        {children}
      </button>
    );
  }
  if (!href) return <div className={ROW}>{children}</div>;
  return (
    <Link
      href={href}
      prefetch={prefetch}
      onNavigate={onNavigate}
      className={`group ${ROW} hover:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ux-brand)]`}
    >
      {children}
    </Link>
  );
}
