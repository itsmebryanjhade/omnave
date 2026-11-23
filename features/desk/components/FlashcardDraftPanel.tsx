'use client';

import React, { useRef, useState } from 'react';
import { Layers, PenLine, Sparkles } from 'lucide-react';
import { buildDrafts, clozeFromSelection, draftsToCards, type ClozeError, type DraftCard, type SkippedLine } from '../templates/drafts';
import type { FlashcardStorage } from '../storage/flashcardStorage';
import type { LocalDraftStorage } from '../storage/localDrafts';
import type { DraftJob } from '../drafts/draftBatch';
import type { ArtifactSource } from '../generation/artifactSource';
import { refsForSources } from '../generation/sourceRevisions';
import { CloudDraftSection } from './CloudDraftSection';
import { SourceReference } from './SourceArtifacts';
import { ChoiceTiles, Disclosure, Studio } from '@/components/ds/controls';

import { PILL_GHOST as ghost, PILL_PRIMARY as primary, PILL_SECONDARY as secondary } from '@/components/ds/buttons';
const field = 'min-h-[44px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-sm text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';

const SKIP_TEXT: Record<SkippedLine['reason'], string> = {
  'missing-side': 'one side is empty',
  ambiguous: 'more than one separator, so it is unclear where the card splits',
  'too-long': 'longer than 4,000 characters',
  duplicate: 'the same card was already found',
  'unsupported-table': 'only two-column tables are used',
};
const CLOZE_TEXT: Record<ClozeError, string> = {
  'empty-selection': 'Select the words to hide first.',
  'selection-spans-lines': 'Select words within a single line.',
  'no-context': 'Select part of a sentence, not the whole line, so the card has something to show.',
  'invalid-selection': 'That selection could not be used. Select the words again.',
  'too-long': 'That passage is too long for one card side.',
};
const SOURCE_TEXT: Record<DraftCard['source'], string> = { 'term-definition': 'term and definition', table: 'table row', cloze: 'cloze', ai: 'AI draft' };

type Draft = DraftCard & { accepted: boolean; jobId?: string; batchIndex?: number };

/**
 * Explicit, rules-based flashcard drafts from a note. It scans only when opened, shows every proposal for editing, and
 * creates nothing until the learner confirms; the result is always a new set, never a change to an existing one.
 */
export function FlashcardDraftPanel({ markdown, noteTitle, flashcards, navigate, workspaceId, drafts: draftStore, sourceSnapshot, sourceSaved = true, onClose }: {
  /** Leaves the maker and returns to the Flashcards tab. */
  onClose?: () => void;
  sourceSnapshot?: ArtifactSource;
  sourceSaved?: boolean;
  markdown: string;
  noteTitle: string;
  flashcards: FlashcardStorage;
  navigate: (url: string) => void;
  /** Local library only: where AI draft batches are kept on this device. */
  workspaceId?: string;
  drafts?: LocalDraftStorage;
}) {
  // 'choose' shows the two ways to make cards; 'review' lists the drafts. Nothing is scanned until the learner asks.
  const [stage, setStage] = useState<'choose' | 'review'>('choose');
  const [method, setMethod] = useState<'rules' | 'ai'>('rules');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [skipped, setSkipped] = useState<SkippedLine[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draftSource, setDraftSource] = useState<ArtifactSource | undefined>(undefined);
  const source = useRef<HTMLTextAreaElement>(null);

  const scan = () => {
    if (!sourceSaved) return;
    setDraftSource(sourceSnapshot ? { ...sourceSnapshot, method: 'rules' } : undefined);
    const result = buildDrafts(markdown, () => crypto.randomUUID());
    setDrafts(result.cards.map((card) => ({ ...card, accepted: true, ...(sourceSnapshot?{sourceRefs:refsForSources(sourceSnapshot)}:{}) })));
    setSkipped(result.skipped);
    setTitle(`${noteTitle.trim() || 'Note'} flashcards`.slice(0, 120));
    setMessage(null);
    setError(null);
    setStage('review');
  };

  const addCloze = () => {
    const area = source.current;
    if (!area) return;
    const result = clozeFromSelection(draftSource?.text??markdown, { start: area.selectionStart, end: area.selectionEnd }, () => crypto.randomUUID());
    if (result.error) { setMessage(CLOZE_TEXT[result.error]); return; }
    setDrafts((current) => [...current, { ...result.card, accepted: true, ...(draftSource?{sourceRefs:refsForSources({...draftSource,additionalSources:undefined})}:{}) }]);
    setMessage(`Added a cloze from line ${result.card.line}.`);
  };

  /** Cloud AI cards join the same list. They are plain editable text like any other draft. */
  const review = (job: DraftJob) => {
    const fresh = job.cards;
    setDraftSource(job.source);
    setDrafts(fresh.map((card) => ({ ...card, source: 'ai' as const, line: 0, accepted: true, jobId: job.jobId, batchIndex: card.batchIndex })));
    setMessage(`Added ${fresh.length} AI drafts below. Read each card before you create the set.`);
    setTitle((current) => current || `${noteTitle.trim() || 'Note'} flashcards`.slice(0, 120));
    setStage('review');
  };

  /** Saves the edits of one AI batch on the device, so a closed app keeps them. */
  const persist = (draft: Draft) => {
    if (!draftStore || draft.jobId === undefined || draft.batchIndex === undefined) return;
    const cards = drafts.filter((item) => item.jobId === draft.jobId && item.batchIndex === draft.batchIndex).map(({ id, front, back, sourceRefs }) => ({ id, front, back, ...(sourceRefs?{sourceRefs}:{}) }));
    draftStore.saveEdits(draft.jobId, draft.batchIndex, cards).catch((failure: unknown) => setError(`Your edit was not saved on this device: ${failure instanceof Error ? failure.message : 'try again'}`));
  };

  const update = (id: string, change: Partial<Draft>) => setDrafts((current) => current.map((draft) => (draft.id === id ? { ...draft, ...change } : draft)));
  const chosen = drafts.filter((draft) => draft.accepted).length;

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const { workspace } = await flashcards.createSet(title, draftsToCards(drafts), draftSource);
      // The learner has reviewed these cards, so the saved AI drafts they came from are no longer needed.
      const jobIds = [...new Set(drafts.flatMap((draft) => (draft.jobId ? [draft.jobId] : [])))];
      if (draftStore) await Promise.all(jobIds.map((jobId) => draftStore.discardJob(jobId).catch(() => undefined)));
      navigate(`/desk/${workspace.id}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not create the flashcard set. Your note is unchanged.');
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => { setDrafts([]); setSkipped([]); setMessage(null); setError(null); setDraftSource(undefined); setStage('choose'); };
  const setAll = (accepted: boolean) => setDrafts((current) => current.map((draft) => ({ ...draft, accepted })));

  const choose = (
    <div className="flex flex-col gap-4">
      <ChoiceTiles
        label="How to make the cards"
        value={method}
        onChange={setMethod}
        options={[
          { value: 'rules', title: 'From your note', text: 'Free and offline. Uses Term :: Definition lines, two-column tables and passages you pick.', icon: <PenLine className="h-5 w-5" /> },
          { value: 'ai', title: 'Write with AI', text: 'Online. AI writes cards from the text you choose and uses credits.', icon: <Sparkles className="h-5 w-5" /> },
        ]}
      />
      {method === 'rules' ? (
        <div className="flex flex-col items-start gap-3 rounded-3xl bg-[var(--ux-canvas)] p-4">
          <p className="m-0 text-sm leading-6 text-[var(--ux-muted)]">Every line written as <code className="rounded bg-[var(--ux-surface)] px-1">Term :: Definition</code> and every two-column table row becomes a draft. You can edit each card and add clozes before anything is saved.</p>
          {!sourceSaved && <p role="status" className="m-0 text-xs text-amber-800">Wait for the note to finish saving before making drafts.</p>}
          <button type="button" className={primary} disabled={!sourceSaved} onClick={scan}>Make flashcards from this note</button>
        </div>
      ) : draftStore && workspaceId ? (
        <CloudDraftSection noteTitle={noteTitle} workspaceId={workspaceId} drafts={draftStore} onReview={review} sourceSnapshot={sourceSnapshot} sourceSaved={sourceSaved} />
      ) : (
        <p role="status" className="m-0 rounded-3xl bg-[var(--ux-canvas)] p-4 text-sm text-[var(--ux-muted)]">AI drafts are only available for notes saved on this device.</p>
      )}
    </div>
  );

  const reviewView = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 flex-1 basis-full text-base font-semibold sm:basis-auto">
          {drafts.length === 0 ? 'No cards found yet' : `Review ${drafts.length} ${drafts.length === 1 ? 'card' : 'cards'}`}
          {drafts.length > 0 && <span className="ml-2 text-sm font-normal text-[var(--ux-muted)]">{chosen} included</span>}
        </h3>
        {drafts.length > 1 && (
          <>
            <button type="button" className={`${ghost} min-h-[36px] px-3 text-xs`} onClick={() => setAll(true)}>Include all</button>
            <button type="button" className={`${ghost} min-h-[36px] px-3 text-xs`} onClick={() => setAll(false)}>Leave all out</button>
          </>
        )}
        <button type="button" className={`${secondary} min-h-[36px] px-3 text-xs`} disabled={busy} onClick={startOver}>Start over</button>
      </div>
      <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">
        Nothing is created until you press Create, and it is always a new set.{drafts.some((draft) => draft.source === 'ai') && ' AI can make mistakes: check each card against your note.'}
      </p>

      {drafts.length === 0 ? (
        <div role="status" className="flex flex-col items-start gap-3 rounded-3xl bg-[var(--ux-canvas)] p-4 text-sm">
          <p className="m-0">No cards found. Write a line like <code>Term :: Definition</code>, add a two-column table, or add a cloze below.</p>
          {draftStore && workspaceId && <button type="button" className={secondary} onClick={() => { startOver(); setMethod('ai'); }}>Write with AI instead</button>}
        </div>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
          {drafts.map((draft, index) => (
            <li key={draft.id} className={`flex min-w-0 flex-col gap-2 rounded-2xl border p-3 transition-opacity motion-reduce:transition-none ${draft.accepted ? 'border-[var(--ux-border)] bg-[var(--ux-surface)]' : 'border-dashed border-[var(--ux-border)] bg-[var(--ux-canvas)] opacity-70'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-semibold text-[var(--ux-muted)]">Card {index + 1} · {draft.source === 'ai' ? SOURCE_TEXT.ai : `line ${draft.line}, ${SOURCE_TEXT[draft.source]}`}</span>
                <label className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ux-ink)]">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--ux-brand)]" checked={draft.accepted} onChange={(event) => update(draft.id, { accepted: event.target.checked })} />
                  Include<span className="sr-only"> card {index + 1}</span>
                </label>
              </div>
              <input aria-label={`Front of card ${index + 1}`} placeholder="Front" className={`${field} font-semibold`} value={draft.front} onChange={(event) => update(draft.id, { front: event.target.value })} onBlur={() => persist(draft)} />
              <textarea aria-label={`Back of card ${index + 1}`} placeholder="Back" className={`${field} min-h-[72px] resize-y`} value={draft.back} onChange={(event) => update(draft.id, { back: event.target.value })} onBlur={() => persist(draft)} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col rounded-3xl border border-[var(--ux-border)] px-4 py-1">
        <Disclosure label="Add a cloze from the note text">
          <div className="flex flex-col items-start gap-2 pb-3">
            <p className="m-0 text-xs text-[var(--ux-muted)]">Select the words to hide in the text below, then press the button. The sentence becomes the front and the hidden words the answer.</p>
            <textarea ref={source} readOnly aria-label="Note text to select from" className={`${field} min-h-[160px] font-mono`} value={draftSource?.text ?? markdown} />
            <button type="button" className={secondary} onClick={addCloze}>Add cloze from selection</button>
          </div>
        </Disclosure>
        {skipped.length > 0 && (
          <Disclosure label={`${skipped.length} ${skipped.length === 1 ? 'line was' : 'lines were'} skipped`}>
            <ul className="m-0 flex list-disc flex-col gap-1 pb-3 pl-5 text-xs">
              {skipped.map((item) => <li key={`${item.line}-${item.reason}`}>Line {item.line}: {SKIP_TEXT[item.reason]} (<code>{item.text}</code>)</li>)}
            </ul>
          </Disclosure>
        )}
      </div>
      {message && <p role="status" className="m-0 text-xs">{message}</p>}
    </div>
  );

  const footer = stage === 'review' ? (
    <>
      <label htmlFor="draft-set-title" className="sr-only">Set title</label>
      <input id="draft-set-title" placeholder="Set title" className={`${field} min-w-[12rem] flex-1`} value={title} onChange={(event) => setTitle(event.target.value)} />
      <button type="button" className={primary} disabled={busy || chosen === 0} onClick={() => void create()}>
        Create flashcard set ({chosen} {chosen === 1 ? 'card' : 'cards'})
      </button>
      {error && <p role="alert" className="m-0 w-full text-xs text-red-700">{error}</p>}
    </>
  ) : undefined;

  return (
    <Studio
      label="Make flashcards"
      icon={<Layers className="h-5 w-5" />}
      iconClass="bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"
      title="Make flashcards"
      subtitle={`From ${noteTitle.trim() || 'this note'}`}
      onClose={onClose}
      closeDisabled={busy}
      footer={footer}
    >
      {stage === 'choose' ? choose : draftSource ? <SourceReference source={draftSource}>{reviewView}</SourceReference> : reviewView}
    </Studio>
  );
}
