'use client';

import React, { useId, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

// Form controls for the workspace that replace native <select> menus and <details> triangles (section 13).
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';

export interface SegmentOption<T> { value: T; label: React.ReactNode; hint?: React.ReactNode }

/** A short list of exclusive choices as one row of pills (radio group). Arrow keys move the choice. */
export function Segmented<T extends string | number>({ label, options, value, onChange, disabled }: {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const move = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    (event.currentTarget.parentElement?.children[(index + step + options.length) % options.length] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-canvas)] p-1">
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={`inline-flex min-h-[44px] flex-col items-center justify-center rounded-full px-3 text-sm leading-tight sm:px-4 transition-colors motion-reduce:transition-none disabled:opacity-50 ${FOCUS} ${
              checked ? 'bg-[var(--ux-surface)] font-semibold text-[var(--ux-ink)] shadow-sm' : 'font-medium text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'
            }`}
          >
            <span>{option.label}</span>
            {option.hint && <span className="text-[11px] font-normal text-[var(--ux-muted)]">{option.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** An on/off choice that can be combined with others (for example, question types). */
export function ToggleChip({ pressed, onChange, disabled, children }: { pressed: boolean; onChange: (pressed: boolean) => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm transition-colors motion-reduce:transition-none disabled:opacity-50 ${FOCUS} ${
        pressed
          ? 'border-transparent bg-[var(--ux-notes-bg)] font-semibold text-[var(--ux-notes-ink)]'
          : 'border-[var(--ux-border)] bg-[var(--ux-surface)] font-medium text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'
      }`}
    >
      <span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded-full ${pressed ? 'bg-[var(--ux-notes-ink)] text-white' : 'border border-[var(--ux-border)]'}`}>
        {pressed && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

/** Show or hide extra detail with a labelled button. Closed content is not rendered. */
export function Disclosure({ label, defaultOpen = false, children, className = '' }: { label: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-1 text-sm font-semibold text-[var(--ux-ink)] hover:text-[var(--ux-brand)] ${FOCUS}`}
      >
        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        {label}
      </button>
      {open && <div id={id} className="pt-2">{children}</div>}
    </div>
  );
}

export interface ChoiceTileOption<T> { value: T; title: string; text: string; icon?: React.ReactNode; badge?: React.ReactNode }

/** Two or three big exclusive options, each a card with a title and one line. */
export function ChoiceTiles<T extends string>({ label, options, value, onChange }: { label: string; options: readonly ChoiceTileOption<T>[]; value: T | null; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`flex min-h-[88px] items-start gap-3 rounded-3xl border-2 p-4 text-left transition-colors motion-reduce:transition-none ${FOCUS} ${
              checked ? 'border-[var(--ux-brand)] bg-[var(--ux-notes-bg)]' : 'border-[var(--ux-border)] bg-[var(--ux-surface)] hover:border-[var(--ux-notes-ink)]/40'
            }`}
          >
            {option.icon && <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--ux-surface)] text-[var(--ux-notes-ink)]">{option.icon}</span>}
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-[var(--ux-ink)]">{option.title}{option.badge}</span>
              <span className="mt-0.5 block text-sm leading-5 text-[var(--ux-muted)]">{option.text}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The full-width frame for a making flow: header with icon, title and close, a body, and a sticky action bar. */
export function Studio({ icon, iconClass = '', title, subtitle, onClose, closeLabel = 'Close', closeDisabled, footer, children, label }: {
  icon: React.ReactNode;
  iconClass?: string;
  title: string;
  subtitle?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  closeDisabled?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <section aria-label={label ?? title} className="flex min-w-0 flex-col gap-5 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-[var(--ux-ink)] sm:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconClass}`}>{icon}</span>
        <div className="min-w-[12rem] flex-1">
          <h2 className="m-0 text-xl font-semibold">{title}</h2>
          {subtitle && <p className="m-0 text-sm text-[var(--ux-muted)]">{subtitle}</p>}
        </div>
        {onClose && <button type="button" onClick={onClose} disabled={closeDisabled} className={`ml-auto inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)] disabled:opacity-50 ${FOCUS}`}>{closeLabel}</button>}
      </header>
      {children}
      {footer && (
        <div className="sticky bottom-4 z-10 -mx-2 flex flex-wrap items-center gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-3 shadow-[0_8px_24px_rgba(31,27,46,0.08)] sm:-mx-3">
          {footer}
        </div>
      )}
    </section>
  );
}
