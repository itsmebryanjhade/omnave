'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeftRight, BookOpen, ChevronRight, FileText, HelpCircle, Layers, PackageOpen, Search } from 'lucide-react';
import { formatLibraryRelationships } from '@/features/library/model';
import type { LibraryFilter, LibraryWorkspace } from '@/features/library/types';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { useSearchParams } from 'next/navigation';
import { readLibraryQuery } from '@/lib/topBarTools';
import { searchLocalLibrary, type LocalLibraryEntry } from '../storage/localLibrary';
import { deskStorageHref } from '../storage/noteStorage';
import { pruneSelection, toggleSelection } from '../portable/portableUi';
import { KIND_LABEL, libraryKind, libraryTotals, plural, relativeAge, type HomeKind } from '../homeModel';
import { Card, Chip, EmptyPreview, FilterChips, FOCUS_RING, IconWell, PageHeader, StatCard, StatGrid, TableCard, TableRow, type Tone } from '../../../components/ds/dashboard';
import { PILL_GHOST, PILL_PRIMARY, PILL_SECONDARY } from '@/components/ds/buttons';
import { LibraryRowsSkeleton, StatBones } from '@/components/ds/skeleton';
import { PortableExportControls } from './PortableExportControls';
import { AccountTransferPanel } from './AccountTransferPanel';
import { PortableImportPanel } from './PortableImportPanel';

const FILTERS: readonly { key: LibraryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'notes', label: 'Notes' },
  { key: 'documents', label: 'Documents' },
  { key: 'flashcards', label: 'Flashcards' },
  { key: 'quizzes', label: 'Quizzes' },
];
const KIND_TONE: Record<HomeKind, Tone> = { note: 'notes', document: 'import', flashcards: 'cards', quiz: 'quiz' };
const KIND_ICON: Record<HomeKind, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = { note: FileText, document: BookOpen, flashcards: Layers, quiz: HelpCircle };
const COLUMNS = 'minmax(0,1fr)_minmax(0,220px)_140px_24px';
const GHOST_ROWS = [
  { title: 'Cell structure', label: '24 cards', tone: 'cards' as Tone, Icon: Layers },
  { title: 'Photosynthesis notes', label: 'Note', tone: 'notes' as Tone, Icon: FileText },
  { title: 'Chapter 3 quiz', label: '10 questions', tone: 'quiz' as Tone, Icon: HelpCircle },
];

// One half of "Back up or move": the same icon, title and line on both sides, then that side's controls.
function BackupHalf({ tone, icon, title, text, children }: { tone: Tone; icon: React.ReactNode; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl bg-[var(--ux-canvas)] p-4">
      <div className="flex items-start gap-3">
        <IconWell tone={tone} size="md">{icon}</IconWell>
        <div className="min-w-0">
          <h3 className="m-0 text-sm font-semibold">{title}</h3>
          <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{text}</p>
        </div>
      </div>
      {/* Pushed to the bottom so both halves line up their buttons. */}
      <div className="mt-auto">{children}</div>
    </div>
  );
}

function itemPath(item: LibraryWorkspace, filter: LibraryFilter): string {
  const tab = filter === 'flashcards' ? 'flashcards' : filter === 'quizzes' ? 'quiz' : null;
  return `/desk/${item.id}${tab ? `?tab=${tab}` : ''}`;
}

/** Everything stored on this device, searchable without a network. Cloud items are never listed here. */
export function LocalLibraryView() {
  const { notes, navigate } = useDeskStorage();
  const [entries, setEntries] = useState<LocalLibraryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const urlQuery = readLibraryQuery(useSearchParams().toString());
  const [query, setQuery] = useState(urlQuery);
  // The top bar search arrives as ?q=; a new ?q= replaces the box, typing still works afterwards.
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    if (urlQuery) setQuery(urlQuery);
  }
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [lastExport, setLastExport] = useState<{ blob: Blob; fileName: string } | null>(null);

  useEffect(() => {
    if (!notes.library) return;
    let active = true;
    notes.library.load()
      .then((value) => { if (active) { setEntries(value); setError(null); setSelected((current) => pruneSelection(current, value.map((entry) => entry.item.id))); } })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : 'Could not open your Library.'); });
    return () => { active = false; };
  }, [notes, attempt]);

  const visible = useMemo(() => (entries ? searchLocalLibrary(entries, { filter, query }) : []), [entries, filter, query]);
  const totals = useMemo(() => (entries ? libraryTotals(entries) : null), [entries]);
  const sets = entries ? entries.filter((entry) => entry.item.flashcardCount > 0).length : 0;
  const filtering = query.trim() !== '' || filter !== 'all';

  if (!notes.library) {
    return <p role="alert" className="py-8 text-sm text-[var(--ux-ink)]">The local Library is not available in this view.</p>;
  }

  const reload = () => setAttempt((value) => value + 1);

  return (
    <div className="w-full space-y-6 font-poppins text-[var(--ux-ink)]">
      <PageHeader
        eyebrow="Saved on this device · search works offline"
        title="Library"
        actions={notes.portable && (
          <div className="flex flex-wrap gap-2">
            {selecting && visible.length > 0 && (
              <button type="button" onClick={() => setSelected(visible.map((item) => item.id))} className={PILL_SECONDARY}>Select all shown</button>
            )}
            <button
              type="button"
              aria-pressed={selecting}
              onClick={() => { setSelecting((value) => !value); setSelected([]); }}
              className={selecting ? PILL_PRIMARY : PILL_SECONDARY}
            >
              {selecting ? 'Done selecting' : 'Select items to export'}
            </button>
          </div>
        )}
      />

      {!entries && !error && <StatBones />}
      {totals && (
        <div className="ds-rise">
        <StatGrid label="Library overview">
          <StatCard label="Notes" icon={<FileText className="h-4 w-4" aria-hidden="true" />} tone="notes" value={totals.notes} caption="on this device" />
          <StatCard label="Documents" icon={<BookOpen className="h-4 w-4" aria-hidden="true" />} tone="import" value={totals.documents} caption="originals kept" />
          <StatCard label="Flashcards" icon={<Layers className="h-4 w-4" aria-hidden="true" />} tone="cards" value={totals.cards} caption={`cards in ${plural(sets, 'set')}`} />
          <StatCard label="Quizzes" icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />} tone="quiz" value={totals.quizzes} caption="practice quizzes" />
        </StatGrid>
        </div>
      )}

      <div className="ds-rise [animation-delay:60ms]">
      <TableCard
        label="Library items"
        title={entries ? plural(visible.length, 'item') : 'Items'}
        columns={selecting ? 'minmax(0,1fr)' : COLUMNS}
        headings={!selecting && visible.length > 0 ? ['Name', 'Contents', 'Last edited', ''] : undefined}
        toolbar={<FilterChips label="Filter Library by type" options={FILTERS} value={filter} onChange={setFilter} />}
        actions={(
          <div className="w-full sm:w-72">
            <label htmlFor="local-library-search" className="sr-only">Search your Library</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ux-muted)]" aria-hidden="true" />
              <input
                id="local-library-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search titles and note text"
                className={`min-h-11 w-full rounded-full border border-[var(--ux-border)] bg-[var(--ux-canvas)] pl-9 pr-4 text-sm text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] ${FOCUS_RING}`}
              />
            </div>
          </div>
        )}
      >
        {selecting && notes.portable && (
          <div className="border-t border-[var(--ux-border)] bg-[var(--ux-canvas)] px-5 py-4">
            {selecting && <PortableExportControls portable={notes.portable} selected={selected} onExported={setLastExport} />}
          </div>
        )}
        {error ? (
          <div role="alert" className="flex flex-col items-center gap-3 border-t border-[var(--ux-border)] px-5 py-10 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
            <p className="m-0 text-sm text-red-700">{error}</p>
            <button type="button" onClick={() => { setError(null); reload(); }} className={PILL_SECONDARY}>Retry</button>
          </div>
        ) : entries === null ? (
          <div role="status" aria-busy="true"><span className="sr-only">Loading your Library…</span><LibraryRowsSkeleton rows={4} /></div>
        ) : visible.length === 0 && filtering ? (
          <div className="flex flex-col items-center gap-3 border-t border-[var(--ux-border)] px-5 py-12 text-center">
            <Search className="h-6 w-6 text-[var(--ux-muted)]" aria-hidden="true" />
            <h2 className="m-0 text-base font-semibold">No results found</h2>
            <p className="m-0 text-sm text-[var(--ux-muted)]">Try another search or clear your filters.</p>
            <button type="button" onClick={() => { setQuery(''); setFilter('all'); }} className={`${PILL_GHOST} text-[var(--ux-brand)]`}>Clear search and filters</button>
          </div>
        ) : visible.length === 0 ? (
          <div className="border-t border-[var(--ux-border)]">
            <EmptyPreview
              title="Your Library is empty"
              text="Create a note, a flashcard set, or a quiz to get started."
              action={<Link href={deskStorageHref('/desk', 'local')} prefetch={false} onNavigate={(event) => { event.preventDefault(); navigate('/desk'); }} className={PILL_PRIMARY}>Go to Home</Link>}
            >
              <div className="space-y-2">
                {GHOST_ROWS.map(({ title, label, tone, Icon }) => (
                  <div key={title} className="flex items-center gap-3 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2.5 text-left">
                    <IconWell tone={tone} size="md"><Icon className="h-4 w-4" /></IconWell>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</span>
                    <Chip tone={tone}>{label}</Chip>
                  </div>
                ))}
              </div>
            </EmptyPreview>
          </div>
        ) : (
          <ul className="m-0 list-none p-0" aria-label={plural(visible.length, 'item')}>
            {visible.map((item) => {
              const kind = libraryKind(item);
              const Icon = KIND_ICON[kind];
              const path = itemPath(item, filter);
              return (
                <li key={item.id} className="flex items-stretch">
                  {selecting && (
                    <label className="flex min-h-11 w-14 shrink-0 cursor-pointer items-center justify-center border-t border-[var(--ux-border)]">
                      <input
                        type="checkbox"
                        checked={selected.includes(item.id)}
                        onChange={() => setSelected((current) => toggleSelection(current, item.id))}
                        aria-label={`Select ${item.title || 'Untitled item'}`}
                        className={`h-5 w-5 accent-[var(--ux-brand)] ${FOCUS_RING}`}
                      />
                    </label>
                  )}
                  <div className="min-w-0 flex-1">
                    <TableRow href={deskStorageHref(path, 'local')} prefetch={false} onNavigate={(event) => { event.preventDefault(); navigate(path); }}>
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        <IconWell tone={KIND_TONE[kind]} size="md"><Icon className="h-4 w-4" aria-hidden={true} /></IconWell>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{item.title || 'Untitled item'}</span>
                          <span className="block text-xs text-[var(--ux-muted)] md:hidden">
                            {[KIND_LABEL[kind], ...formatLibraryRelationships(item)].join(' · ')} · edited {relativeAge(item.updatedAt)}
                          </span>
                        </span>
                      </span>
                      {!selecting && (
                        <>
                          <span className="hidden flex-wrap gap-1.5 md:flex">
                            {formatLibraryRelationships(item).map((label) => <Chip key={label} tone={KIND_TONE[kind]}>{label}</Chip>)}
                          </span>
                          <span className="hidden text-sm text-[var(--ux-muted)] md:block">{relativeAge(item.updatedAt)}</span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ux-muted)] transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
                        </>
                      )}
                    </TableRow>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </TableCard>
      </div>

      {notes.portable && (
        <div className="ds-rise [animation-delay:120ms]">
        <Card title="Back up or move" actions={<span className="text-xs text-[var(--ux-muted)]">Files and transfers stay under your control</span>}>
          <div className="grid gap-3 lg:grid-cols-2">
            <BackupHalf tone="import" icon={<PackageOpen className="h-4 w-4" aria-hidden="true" />} title="Import a package" text="Open an .omnave file you exported or were given. You see what it adds before anything is stored.">
              <PortableImportPanel portable={notes.portable} onImported={reload} />
            </BackupHalf>
            {/* The toggle sits in its half; once open, Send and Fetch take a full-width row beneath both halves. */}
            <AccountTransferPanel
              portable={notes.portable}
              exported={lastExport}
              onImported={reload}
              frame={(toggle) => (
                <BackupHalf tone="notes" icon={<ArrowLeftRight className="h-4 w-4" aria-hidden="true" />} title="Move between devices" text="Send an exported package through your account, then fetch it on your other device.">
                  {toggle}
                </BackupHalf>
              )}
            />
          </div>
        </Card>
        </div>
      )}
    </div>
  );
}
