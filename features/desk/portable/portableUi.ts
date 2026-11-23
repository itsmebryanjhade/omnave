import { LocalNoteError } from '#note-model';
import { DEFAULT_PACKAGE_LIMITS } from '#portable-zip';
import type { ExportResult } from '#portable-export';
import type { ImportOutcome, ImportPlan } from '#import-plan';
import type { ImportResult } from '#import-package';

// Wording and small rules for the export and import screens, kept out of the components so they can be tested.

export const PORTABLE_NOTICE = 'This file is not encrypted. It holds your notes and documents as they are, so anyone who gets the file can read it. Keep it somewhere you trust.';

export const toggleSelection = (selected: string[], id: string) => (selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
export const pruneSelection = (selected: string[], available: string[]) => selected.filter((id) => available.includes(id));
export const exportButtonLabel = (count: number) => (count > 0 ? `Export ${count} selected` : 'Export selected');

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const REASON = { 'still-converting': 'still converting', 'needs-attention': 'needs attention' } as const;

export function describeExport(result: Pick<ExportResult, 'fileName' | 'counts' | 'skipped' | 'missing'>): string[] {
  const lines = [`Saved ${plural(result.counts.workspaces, 'item')} as ${result.fileName}.`];
  for (const item of result.skipped) lines.push(`Left out “${item.title}”: it is ${REASON[item.reason]}.`);
  if (result.missing.length) lines.push(`${plural(result.missing.length, 'selected item was', 'selected items were')} no longer in your Library and left out.`);
  return lines;
}

const OUTCOME_LABEL: Record<ImportOutcome, string> = { created: 'New', unchanged: 'Already here', 'conflict-copy': 'Kept as a copy' };

export function previewRows(plan: Pick<ImportPlan, 'workspaces'>) {
  return plan.workspaces.map((planned) => ({ id: planned.workspaceId, title: planned.workspace.title, outcome: planned.outcome, label: OUTCOME_LABEL[planned.outcome] }));
}

/** Refuses files that cannot be a package before any byte is read. */
export function checkPackageFile(file: { name: string; size: number }) {
  if (!file.name.toLowerCase().endsWith('.omnave')) throw new LocalNoteError('PACKAGE_UNSUPPORTED', 'Choose a study package file ending in .omnave.');
  if (file.size === 0) throw new LocalNoteError('PACKAGE_CORRUPT', 'This file is empty, so it was not opened.');
  if (file.size > DEFAULT_PACKAGE_LIMITS.maxPackageBytes) throw new LocalNoteError('PACKAGE_TOO_LARGE', 'This file is larger than 100 MiB, so it was not opened.');
}

export function describeImportResult(result: Pick<ImportResult, 'imported' | 'copies' | 'unchanged' | 'historyRecords' | 'cancelled' | 'notStored'> & { failed: { title: string; error: { message: string } } | null }): string[] {
  const parts = [
    `Imported ${plural(result.imported, 'new item')}`,
    result.copies ? `${result.copies} kept as a copy because ${result.copies === 1 ? 'it differs' : 'they differ'} from yours` : '',
    result.unchanged ? `${result.unchanged} already here` : '',
  ].filter(Boolean);
  const lines = [`${parts.join(', ')}.${result.historyRecords ? ` ${plural(result.historyRecords, 'study record')} added.` : ''}`];
  if (result.cancelled) lines.push('Import cancelled. What was already stored is complete; nothing was left half-done.');
  if (result.failed) lines.push(`Stopped at “${result.failed.title}”: ${result.failed.error.message}`);
  if (result.notStored.length) lines.push(`Not stored: ${result.notStored.map((title) => `“${title}”`).join(', ')}. Import the file again to add them.`);
  return lines;
}
