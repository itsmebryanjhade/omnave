'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Upload,
  BookOpen,
  Plus,
  Layers,
  HelpCircle,
  Loader2,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import type { WorkspaceSummary } from '../types';
import { deskStorageHref, type DeskStorageMode } from '../storage/noteStorage';
import { StorageSwitch } from '../storage/StorageSwitch';
import { HOME_FILTERS, KIND_LABEL, OPEN_LABEL, dayEyebrow, filterRecent, homeKind, relativeAge, type HomeFilter, type HomeKind } from '../homeModel';
import { firstName } from '@/lib/studyProfile';
import { ActionTile, Card, Chip, EmptyPreview, FilterChips, IconWell, PageHeader, PlaceholderTile, TableCard, TableRow, TONE, FOCUS_RING, type Tone } from '../../../components/ds/dashboard';
import { PILL_PRIMARY } from '@/components/ds/buttons';

interface DeskLandingProps {
  recent: WorkspaceSummary[];
  /** Creates a note; a title comes from a subject shortcut. */
  onCreateNote: (title?: string) => void;
  onUploadMaterial?: () => void;
  onCreateFlashcardSet?: () => void;
  onCreateQuiz?: () => void;
  creating?: boolean;
  storageMode?: DeskStorageMode;
  onOpenWorkspace?: (id: string) => void;
  /** Local Desk: open the Library through the Desk's own navigation instead of a routed page load. */
  onOpenLibrary?: () => void;
  /** The overview strip (real numbers from this device), shown under the heading. */
  stats?: React.ReactNode;
  /** From workspace setup on this device: greets by name and offers a note shortcut per subject. */
  profile?: { name: string; subjects: string[] } | null;
}

// Kinds keep their tool tint everywhere (docs/design/DESIGN_SYSTEM.md sections 12 and 13).
const KIND_TONE: Record<HomeKind, Tone> = { note: 'notes', document: 'import', flashcards: 'cards', quiz: 'quiz' };
const KIND_ICON: Record<HomeKind, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = { note: FileText, document: BookOpen, flashcards: Layers, quiz: HelpCircle };
const RECENT_COLUMNS = 'minmax(0,1fr)_140px_160px_24px';
const PRIMARY = `${PILL_PRIMARY} w-max`;

/** A faded sample of the Recent list for the empty state (decorative). */
const GHOST_ROWS = [
  { title: 'Cell structure', label: 'Flashcards', tone: 'cards' as Tone, Icon: Layers },
  { title: 'Photosynthesis notes', label: 'Note', tone: 'notes' as Tone, Icon: FileText },
];

export function DeskLanding({
  recent,
  onCreateNote,
  onUploadMaterial,
  onCreateFlashcardSet,
  onCreateQuiz,
  creating = false,
  storageMode,
  onOpenWorkspace,
  onOpenLibrary,
  stats,
  profile,
}: DeskLandingProps) {
  const [filter, setFilter] = useState<HomeFilter>('all');
  const local = storageMode === 'local';
  const libraryHref = local ? '/desk/library' : '/library';
  const hrefFor = (id: string) => (storageMode ? deskStorageHref(`/desk/${id}`, storageMode) : `/desk/${id}`);
  const openWorkspace = onOpenWorkspace
    ? (id: string) => (event: { preventDefault: () => void }) => { event.preventDefault(); onOpenWorkspace(id); }
    : undefined;
  const latest = recent[0];
  const shown = filterRecent(recent, filter);
  const filterLabel = HOME_FILTERS.find((item) => item.key === filter)?.label.toLowerCase();

  return (
    <div className="w-full space-y-6 text-[var(--ux-ink)]">
      {/* Landing depth, kept to the header: one lavender glow, plus a faint dot grid from 768 px; never behind lists.
          The empty Recent list has no button of its own: the "Get started" card above already offers "Write a note". */}
      <div className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden md:block [background-image:radial-gradient(var(--ux-border)_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_55%_90%_at_15%_50%,#000,transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-10 left-0 -z-10 h-40 w-72 rounded-full bg-[var(--ux-notes-bg)] opacity-60 blur-3xl" />
        <PageHeader
          eyebrow={dayEyebrow()}
          title={profile?.name ? `What will you study today, ${firstName(profile.name)}?` : 'What will you study today?'}
          actions={storageMode && <StorageSwitch mode={storageMode} compact />}
        />
      </div>

      {stats && <div className="ds-rise">{stats}</div>}

      <div className="ds-rise grid gap-4 [animation-delay:60ms] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {latest ? (
          <Link
            href={hrefFor(latest.id)}
            prefetch={local ? false : undefined}
            onNavigate={openWorkspace?.(latest.id)}
            className={`group flex flex-col justify-between gap-4 rounded-3xl p-6 transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none ${FOCUS_RING} focus-visible:ring-offset-2 ${TONE.notes}`}
          >
            <span className="space-y-2">
              <span className="block text-xs font-semibold">Continue where you left off</span>
              <span className="block text-2xl font-semibold leading-tight">{latest.title || 'Untitled workspace'}</span>
              <span className="block text-sm opacity-90">
                {KIND_LABEL[homeKind(latest)]} · edited {relativeAge(latest.updatedAt)} · {local ? 'saved on this device' : 'saved to your account'}
              </span>
            </span>
            <span className={PRIMARY}>
              {OPEN_LABEL[homeKind(latest)]}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden="true" />
            </span>
          </Link>
        ) : (
          <div className={`flex flex-col justify-between gap-4 rounded-3xl p-6 ${TONE.notes}`}>
            <span className="space-y-2">
              <span className="block text-xs font-semibold">Get started</span>
              <span className="block text-2xl font-semibold leading-tight">Start your first note</span>
              <span className="block text-sm opacity-90">Write or import something, then turn it into flashcards and a quiz.</span>
            </span>
            <button type="button" onClick={() => onCreateNote()} disabled={creating} className={PRIMARY}>
              Write a note <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <Card id="create" aria-labelledby="create-heading" className="scroll-mt-6 space-y-3">
          <h2 id="create-heading" className="m-0 text-base font-semibold">Create</h2>
          <div className="grid grid-cols-2 gap-2">
            <ActionTile
              tone="notes"
              onClick={() => onCreateNote()}
              disabled={creating}
              icon={creating
                ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                : <FileText className="h-5 w-5" aria-hidden="true" />}
              label="New note"
              extra={<Plus className="h-4 w-4 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0 motion-reduce:transform-none motion-reduce:transition-opacity" aria-hidden="true" />}
            />
            {onCreateFlashcardSet
              ? <ActionTile tone="cards" onClick={onCreateFlashcardSet} icon={<Layers className="h-5 w-5" aria-hidden="true" />} label="New flashcard set" />
              : <PlaceholderTile icon={<Layers className="h-5 w-5" aria-hidden="true" />} label="New flashcard deck (coming soon)" />}
            {onCreateQuiz
              ? <ActionTile tone="quiz" onClick={onCreateQuiz} icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />} label="New practice quiz" />
              : <PlaceholderTile icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />} label="New practice quiz (coming soon)" />}
            {/* Main Desk opens the new flow; isolated component previews keep the legacy link. */}
            {local && !onUploadMaterial
              ? <PlaceholderTile icon={<Upload className="h-5 w-5" aria-hidden="true" />} label="Local import coming soon" />
              : onUploadMaterial
                ? <ActionTile tone="import" onClick={onUploadMaterial} icon={<Upload className="h-5 w-5" aria-hidden="true" />} label={local ? 'Import a document' : 'Upload material'} />
                : <ActionTile tone="import" href="/upload" icon={<Upload className="h-5 w-5" aria-hidden="true" />} label="Upload material" />}
          </div>
          {profile && profile.subjects.length > 0 && (
            <div role="group" aria-label="Your subjects" className="flex flex-wrap gap-2 border-t border-[var(--ux-border)] pt-3">
              {profile.subjects.map((subject) => (
                <button
                  key={subject}
                  type="button"
                  onClick={() => onCreateNote(subject)}
                  disabled={creating}
                  aria-label={`New note: ${subject}`}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--ux-notes-bg)] px-3 text-sm font-semibold text-[var(--ux-notes-ink)] hover:brightness-95 disabled:opacity-60 ${FOCUS_RING}`}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />{subject}
                </button>
              ))}
            </div>
          )}
          <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">
            {local
              ? onUploadMaterial
                ? 'Import converts a PDF, Word, or PowerPoint file, or opens Markdown or text, on this device. Nothing is uploaded.'
                : 'Document conversion is available in Cloud Library.'
              : 'Upload converts PDF, Word, PowerPoint, Excel, and more into editable Markdown.'}
          </p>
        </Card>
      </div>

      <div id="recent-workspaces" className="ds-rise scroll-mt-6 [animation-delay:120ms]">
        <TableCard
          label="Recent work"
          title="Recent"
          columns={RECENT_COLUMNS}
          headings={recent.length > 0 && shown.length > 0 ? ['Name', 'Type', 'Last edited', ''] : undefined}
          toolbar={<FilterChips label="Show recent work by type" options={HOME_FILTERS} value={filter} onChange={setFilter} />}
          actions={(
            <Link
              href={libraryHref}
              prefetch={local ? false : undefined}
              onNavigate={local && onOpenLibrary ? (event) => { event.preventDefault(); onOpenLibrary(); } : undefined}
              className={`inline-flex min-h-[44px] items-center p-2 text-sm font-semibold text-[var(--ux-brand)] hover:underline ${FOCUS_RING}`}
            >
              {local ? 'View all in Library' : 'Choose from Library'}
            </Link>
          )}
        >
          {recent.length === 0 ? (
            <EmptyPreview
              title="No recent workspaces yet"
              text={local ? 'Create a note to start writing on this device.' : 'Start with a new note, upload your study material, or browse existing items in your Library.'}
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
          ) : shown.length === 0 ? (
            <p className="m-0 p-8 text-center text-sm text-[var(--ux-muted)]">No {filterLabel} here yet.</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {shown.map((workspace) => {
                const kind = homeKind(workspace);
                const Icon = KIND_ICON[kind];
                return (
                  <li key={workspace.id}>
                    <TableRow href={hrefFor(workspace.id)} prefetch={local ? false : undefined} onNavigate={openWorkspace?.(workspace.id)}>
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        <IconWell tone={KIND_TONE[kind]} size="md"><Icon className="h-4 w-4" aria-hidden={true} /></IconWell>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{workspace.title || 'Untitled workspace'}</span>
                          <span className="block text-xs text-[var(--ux-muted)] md:hidden">{KIND_LABEL[kind]} · edited {relativeAge(workspace.updatedAt)}</span>
                        </span>
                      </span>
                      <span className="hidden md:block"><Chip tone={KIND_TONE[kind]}>{KIND_LABEL[kind]}</Chip></span>
                      <span className="hidden text-sm text-[var(--ux-muted)] md:block">{relativeAge(workspace.updatedAt)}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ux-muted)] transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
                    </TableRow>
                  </li>
                );
              })}
            </ul>
          )}
        </TableCard>
      </div>
    </div>
  );
}
