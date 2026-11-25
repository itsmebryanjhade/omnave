import React from 'react';

// Loading skeletons shaped like the real pages, so nothing jumps when the content arrives. Server-safe (no hooks):
// used by route loading.tsx files and by client views while they read the device.

/** One placeholder shape. Decorative: the surrounding status carries the spoken label. */
export function Bone({ className = '' }: { className?: string }) {
  // Fully round by default; a bone that sets its own corners keeps them (two rounded-* classes would conflict).
  return <span aria-hidden="true" className={`ds-skeleton block ${/rounded-/.test(className) ? '' : 'rounded-full '}${className}`} />;
}

/** The busy region every skeleton sits in: announced once, politely. */
function Busy({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={`w-full text-[var(--ux-ink)] ${className}`}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const CARD = 'rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)]';

/** Eyebrow, page title and an action on the right, like PageHeader. */
export function HeaderBones({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-3">
        <Bone className="h-3.5 w-32" />
        <Bone className="h-8 w-44 rounded-2xl" />
      </div>
      {action && <Bone className="h-11 w-40" />}
    </div>
  );
}

/** Four stat cards: icon and label, a number, a caption. */
export function StatBones({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`${CARD} flex flex-col gap-4 p-5`}>
          <div className="flex items-center gap-2"><Bone className="h-8 w-8 rounded-xl" /><Bone className="h-3.5 w-20" /></div>
          <Bone className="h-7 w-12 rounded-xl" />
          <Bone className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

/** Table rows: an icon well, a title, a chip and a date. Used inside a TableCard or on its own. */
export function LibraryRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul aria-hidden="true" className="m-0 list-none p-0">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex items-center gap-3 border-t border-[var(--ux-border)] px-5 py-4">
          <Bone className="h-9 w-9 shrink-0 rounded-xl" />
          <Bone className={`h-4 ${['w-40', 'w-56', 'w-32', 'w-48', 'w-36'][index % 5]}`} />
          <Bone className="ml-auto hidden h-6 w-20 md:block" />
          <Bone className="hidden h-3.5 w-20 md:block" />
        </li>
      ))}
    </ul>
  );
}

/** A card with a title row and table rows. */
function TableBones({ rows = 5, chips = true }: { rows?: number; chips?: boolean }) {
  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-center gap-2 px-5 py-4">
        <Bone className="h-5 w-24" />
        {chips && [0, 1, 2, 3].map((index) => <Bone key={index} className="hidden h-9 w-20 sm:block" />)}
        <Bone className="ml-auto h-10 w-48" />
      </div>
      <LibraryRowsSkeleton rows={rows} />
    </div>
  );
}

/** A card with a heading and a few lines of text. */
function CardBones({ lines = 3, className = '', tint = '' }: { lines?: number; className?: string; tint?: string }) {
  return (
    <div className={`${tint || CARD} flex flex-col gap-3 p-5 ${className}`}>
      <div className="flex items-center gap-3"><Bone className="h-10 w-10 rounded-2xl" /><Bone className="h-5 w-36" /></div>
      {Array.from({ length: lines }, (_, index) => <Bone key={index} className={`h-3.5 ${index === lines - 1 ? 'w-2/3' : 'w-full'}`} />)}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <Busy label="Loading Home…" className="space-y-6">
      <HeaderBones />
      <StatBones />
      <div className="grid gap-4 lg:grid-cols-2">
        <CardBones lines={2} className="min-h-[180px]" tint="rounded-3xl bg-[var(--ux-notes-bg)]/60" />
        <div className={`${CARD} grid grid-cols-2 gap-3 p-5`}>{[0, 1, 2, 3].map((index) => <Bone key={index} className="h-16 rounded-3xl" />)}</div>
      </div>
      <TableBones rows={3} />
    </Busy>
  );
}

export function LibrarySkeleton() {
  return (
    <Busy label="Loading your Library…" className="space-y-6">
      <HeaderBones />
      <StatBones />
      <TableBones rows={5} />
    </Busy>
  );
}

export function WorkspaceSkeleton() {
  return (
    <Busy label="Loading workspace…" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Bone className="h-11 w-11 shrink-0" />
        <div className="flex flex-col gap-2"><Bone className="h-3 w-24" /><Bone className="h-5 w-56" /></div>
      </div>
      <div className={`${CARD} flex items-center gap-3 p-4`}><Bone className="h-9 w-9 rounded-xl" /><div className="flex flex-1 flex-col gap-2"><Bone className="h-4 w-36" /><Bone className="h-3 w-3/4" /></div><Bone className="hidden h-11 w-32 sm:block" /></div>
      <Bone className="h-[52px] w-full rounded-full sm:w-[460px]" />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(320px,22vw,400px)] lg:items-start">
        <div className={`${CARD} flex min-h-[420px] flex-col gap-4 p-6`}>
          <Bone className="h-8 w-2/3 rounded-2xl" />
          <Bone className="h-[52px] w-72 max-w-full" />
          {['w-full', 'w-11/12', 'w-full', 'w-4/5', 'w-2/3'].map((width, index) => <Bone key={index} className={`h-4 ${width}`} />)}
        </div>
        <div className="flex flex-col gap-3">
          <Bone className="h-5 w-28" />
          <CardBones lines={1} tint="rounded-3xl bg-[var(--ux-cards-bg)]/70" />
          <CardBones lines={1} tint="rounded-3xl bg-[var(--ux-quiz-bg)]/70" />
          <CardBones lines={1} tint="rounded-3xl bg-[var(--ux-summary-bg)]/70" />
        </div>
      </div>
    </Busy>
  );
}

/** Progress: stats, then the chart and rating cards, then the study-days table. The header is optional for the in-page state. */
export function ProgressSkeleton({ header = true }: { header?: boolean }) {
  return (
    <Busy label="Loading your progress…" className="space-y-6">
      {header && <HeaderBones />}
      <StatBones />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className={`${CARD} flex flex-col gap-4 p-5`}>
          <Bone className="h-5 w-24" />
          <div aria-hidden="true" className="flex h-44 items-end gap-2">{[30, 55, 20, 70, 45, 90, 60].map((height, index) => <span key={index} aria-hidden="true" className="ds-skeleton flex-1 rounded-md" style={{ height: `${height}%` }} />)}</div>
        </div>
        <div className={`${CARD} flex flex-col gap-4 p-5`}>
          <Bone className="h-5 w-40" />
          {[0, 1, 2, 3].map((index) => <div key={index} className="flex items-center gap-3"><Bone className="h-3.5 w-12" /><Bone className="h-3 flex-1" /></div>)}
        </div>
      </div>
      <TableBones rows={4} chips={false} />
    </Busy>
  );
}

export function ProfileSkeleton() {
  return (
    <Busy label="Loading your profile…" className="space-y-6">
      <HeaderBones action={false} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className={`${CARD} flex items-center gap-4 p-6`}>
          <Bone className="h-16 w-16 shrink-0" />
          <div className="flex flex-col gap-2"><Bone className="h-5 w-40" /><Bone className="h-3.5 w-48" /><Bone className="h-3 w-32" /></div>
        </div>
        <CardBones lines={2} tint="rounded-3xl bg-[var(--ux-notes-bg)]/60" />
      </div>
      <StatBones />
      <TableBones rows={3} chips={false} />
    </Busy>
  );
}

export function SettingsSkeleton() {
  return (
    <Busy label="Loading settings…" className="space-y-6">
      <HeaderBones action={false} />
      {[3, 2, 2].map((rows, card) => (
        <div key={card} className={CARD}>
          <div className="px-5 py-4"><Bone className="h-5 w-32" /></div>
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="flex items-center gap-3 border-t border-[var(--ux-border)] px-5 py-4">
              <Bone className="h-9 w-9 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2"><Bone className="h-4 w-40" /><Bone className="h-3 w-56 max-w-full" /></div>
              <Bone className="h-6 w-11" />
            </div>
          ))}
        </div>
      ))}
    </Busy>
  );
}

/** Any page whose layout is not known yet: a header and one card. */
export function PageSkeleton({ label = 'Loading…' }: { label?: string }) {
  return (
    <Busy label={label} className="space-y-6">
      <HeaderBones />
      <CardBones lines={4} className="min-h-[220px]" />
    </Busy>
  );
}

/** A tool panel inside a workspace tab (quiz, summary): its tinted header, then a field and a few lines. */
export function PanelSkeleton({ label = 'Loading…', tint = 'bg-[var(--ux-canvas)]' }: { label?: string; tint?: string }) {
  return (
    <Busy label={label} className="flex flex-col gap-4">
      <div className={`flex items-center gap-3 rounded-3xl p-5 ${tint}`}>
        <Bone className="h-11 w-11 rounded-2xl" />
        <div className="flex flex-1 flex-col gap-2"><Bone className="h-5 w-40" /><Bone className="h-3.5 w-2/3" /></div>
      </div>
      <Bone className="h-12 w-full rounded-2xl" />
      <div className={`${CARD} flex flex-col gap-3 p-5`}>{['w-full', 'w-5/6', 'w-2/3'].map((width) => <Bone key={width} className={`h-4 ${width}`} />)}</div>
    </Busy>
  );
}
