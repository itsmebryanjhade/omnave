// Explicit, rules-based flashcard drafts. Each rule reads one structure the learner wrote on purpose: `Term :: Definition`
// lines, two-column Markdown tables, or a passage the learner selected for a cloze. Anything unclear is skipped and
// reported, never guessed or completed. Nothing here runs unless the learner asks, and drafts are only proposals.

const MAX_SIDE = 4000;

export type SkipReason = 'missing-side' | 'ambiguous' | 'too-long' | 'duplicate' | 'unsupported-table';
export type ClozeError = 'invalid-selection' | 'empty-selection' | 'selection-spans-lines' | 'no-context' | 'too-long';

export interface DraftCard {
  sourceRefs?: import('../generation/sourceRevisions').SourceRevisionRef[];
  id: string;
  front: string;
  back: string;
  source: 'term-definition' | 'table' | 'cloze' | 'ai';
  /** 1-based line in the text the draft came from. */
  line: number;
}

export interface SkippedLine { line: number; text: string; reason: SkipReason }
export interface DraftResult { cards: DraftCard[]; skipped: SkippedLine[] }

const clip = (text: string) => (text.length > 80 ? `${text.slice(0, 80)}...` : text);

/** Lines of the text outside fenced code blocks, with their 1-based numbers. */
function proseLines(markdown: string): Array<{ line: number; text: string }> {
  const out: Array<{ line: number; text: string }> = [];
  let fence: string | null = null;
  markdown.split('\n').forEach((raw, index) => {
    const text = raw.replace(/\r$/, '');
    const marker = /^\s*(```|~~~)/.exec(text)?.[1];
    if (marker) {
      fence = fence === null ? marker : fence === marker ? null : fence;
      return;
    }
    if (fence === null) out.push({ line: index + 1, text });
  });
  return out;
}

/** Shared tail of both parsers: limits and exact-duplicate handling. */
function collect(entries: Array<{ line: number; front: string; back: string; text: string; source: DraftCard['source'] }>, newId: () => string): DraftResult {
  const cards: DraftCard[] = [];
  const skipped: SkippedLine[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.front}\u0000${entry.back}`;
    if (entry.front.length > MAX_SIDE || entry.back.length > MAX_SIDE) skipped.push({ line: entry.line, text: clip(entry.text), reason: 'too-long' });
    else if (seen.has(key)) skipped.push({ line: entry.line, text: clip(entry.text), reason: 'duplicate' });
    else {
      seen.add(key);
      cards.push({ id: newId(), front: entry.front, back: entry.back, source: entry.source, line: entry.line });
    }
  }
  return { cards, skipped };
}

const TERM_SEPARATOR = /(?:^|\s)::(?:\s|$)/;

export function parseTermDefinitions(markdown: string, newId: () => string): DraftResult {
  const entries: Parameters<typeof collect>[0] = [];
  const skipped: SkippedLine[] = [];
  for (const { line, text } of proseLines(markdown)) {
    const body = text.replace(/^\s*[-*+]\s+/, '').trim();
    if (!TERM_SEPARATOR.test(body)) continue;
    const parts = body.split(TERM_SEPARATOR).map((part) => part.trim());
    if (parts.length > 2) skipped.push({ line, text: clip(body), reason: 'ambiguous' });
    else if (!parts[0] || !parts[1]) skipped.push({ line, text: clip(body), reason: 'missing-side' });
    else entries.push({ line, front: parts[0], back: parts[1], text: body, source: 'term-definition' });
  }
  const result = collect(entries, newId);
  return { cards: result.cards, skipped: [...skipped, ...result.skipped].sort((a, b) => a.line - b.line) };
}

const UNESCAPED_PIPE = /(?<!\\)\|/;

function splitRow(row: string): string[] {
  let body = row.trim();
  if (body.startsWith('|')) body = body.slice(1);
  if (body.endsWith('|') && !body.endsWith('\\|')) body = body.slice(0, -1);
  return body.split(UNESCAPED_PIPE).map((cell) => cell.replace(/\\\|/g, '|').trim());
}

const isSeparator = (text: string) => text.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(text);

export function parseTable(markdown: string, newId: () => string): DraftResult {
  const lines = proseLines(markdown);
  const entries: Parameters<typeof collect>[0] = [];
  const skipped: SkippedLine[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const header = lines[i];
    const separator = lines[i + 1];
    // A table is a header row directly followed by an alignment row; stray pipes in prose are not tables.
    if (!header.text.includes('|') || separator.line !== header.line + 1 || !isSeparator(separator.text)) continue;
    const columns = splitRow(header.text).length;
    if (splitRow(separator.text).length !== columns) continue;
    let end = i + 2;
    while (end < lines.length && lines[end].line === lines[end - 1].line + 1 && lines[end].text.trim() !== '' && lines[end].text.includes('|')) end++;
    if (columns !== 2) {
      skipped.push({ line: header.line, text: clip(header.text.trim()), reason: 'unsupported-table' });
    } else {
      for (const row of lines.slice(i + 2, end)) {
        const cells = splitRow(row.text);
        if (cells.length > 2) skipped.push({ line: row.line, text: clip(row.text.trim()), reason: 'ambiguous' });
        else if (cells.length < 2 || !cells[0] || !cells[1]) skipped.push({ line: row.line, text: clip(row.text.trim()), reason: 'missing-side' });
        else entries.push({ line: row.line, front: cells[0], back: cells[1], text: row.text.trim(), source: 'table' });
      }
    }
    i = end - 1;
  }
  const result = collect(entries, newId);
  return { cards: result.cards, skipped: [...skipped, ...result.skipped].sort((a, b) => a.line - b.line) };
}

/** Every `Term :: Definition` line and two-column table row in the text, in document order. */
export function buildDrafts(markdown: string, newId: () => string): DraftResult {
  const termDefinitions = parseTermDefinitions(markdown, newId);
  const tables = parseTable(markdown, newId);
  const seen = new Set<string>();
  const cards: DraftCard[] = [];
  const duplicates: SkippedLine[] = [];
  for (const card of [...termDefinitions.cards, ...tables.cards].sort((x, y) => x.line - y.line)) {
    const key = `${card.front}\u0000${card.back}`;
    if (seen.has(key)) duplicates.push({ line: card.line, text: clip(`${card.front} :: ${card.back}`), reason: 'duplicate' });
    else {
      seen.add(key);
      cards.push(card);
    }
  }
  return { cards, skipped: [...termDefinitions.skipped, ...tables.skipped, ...duplicates].sort((x, y) => x.line - y.line) };
}

/** A cloze from a passage the learner selected: the sentence with the selection hidden, and the hidden text as the answer. */
export function clozeFromSelection(
  text: string,
  selection: { start: number; end: number },
  newId: () => string,
): { card: DraftCard; error?: undefined } | { card?: undefined; error: ClozeError } {
  const { start, end } = selection;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > text.length || start > end) return { error: 'invalid-selection' };
  const raw = text.slice(start, end);
  if (raw.trim() === '') return { error: 'empty-selection' };
  if (/[\r\n]/.test(raw)) return { error: 'selection-spans-lines' };
  const from = start + (raw.length - raw.trimStart().length);
  const to = end - (raw.length - raw.trimEnd().length);
  const lineStart = text.lastIndexOf('\n', from - 1) + 1;
  const newline = text.indexOf('\n', to);
  const lineEnd = newline === -1 ? text.length : newline;
  const before = text.slice(lineStart, from).replace(/^\s*(?:[-*+]\s+|\d+[.)]\s+|#{1,6}\s+|>\s+)/, '');
  const after = text.slice(to, lineEnd).replace(/\r$/, '');
  if ((before + after).trim() === '') return { error: 'no-context' };
  const front = `${before}[...]${after}`.trim();
  const answer = text.slice(from, to);
  if (front.length > MAX_SIDE || answer.length > MAX_SIDE) return { error: 'too-long' };
  const line = text.slice(0, from).split('\n').length;
  return { card: { id: newId(), front, back: answer, source: 'cloze', line } };
}

/** The ticked drafts as flashcard fields, ready to be saved like hand-written cards. */
export function draftsToCards(drafts: Array<DraftCard & { accepted: boolean }>): Array<{ id: string; front: string; back: string;sourceRefs?:import('../generation/sourceRevisions').SourceRevisionRef[] }> {
  return drafts.filter((draft) => draft.accepted).map(({ id, front, back, sourceRefs }) => ({ id, front, back, ...(sourceRefs?{sourceRefs}:{}) }));
}
