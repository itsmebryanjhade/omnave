// Turns what the local converter throws into a state and guidance the learner can act on. Pure; the converter's own
// message is kept as `detail` for diagnostics and never shown in place of the guidance.

export type ImportFailureStatus = 'needs-ocr' | 'encrypted' | 'corrupt' | 'too-complex' | 'too-long' | 'unsupported' | 'cancelled' | 'failed';

export interface ImportFailure {
  status: ImportFailureStatus;
  /** What to tell the learner, including that the original file is safe. */
  message: string;
  /** Only unknown failures (a crashed worker, no memory) are worth retrying with the same file. */
  canRetry: boolean;
  /** The converter's own wording, for diagnostics. */
  detail: string;
}

interface ConverterError { code?: unknown; message?: unknown; pages?: unknown; pageCount?: unknown }

// Formats that are containers or have a signature: unrecognized content in a file with one of these names means damage.
const SIGNATURE_EXTENSIONS = new Set(['pdf', 'docx', 'doc', 'pptx', 'ppt', 'xlsx', 'xls', 'odt', 'ods', 'odp', 'epub', 'rtf']);
const KEPT = 'Your original file is kept.';

function pageList(pages: unknown): string {
  if (!Array.isArray(pages) || pages.length === 0) return '';
  const numbers = pages.filter((page): page is number => typeof page === 'number');
  if (numbers.length === 0) return '';
  return numbers.length === 1 ? ` (page ${numbers[0]})` : ` (pages ${numbers.join(', ')})`;
}

export function classifyConversionError(error: unknown, fileName: string): ImportFailure {
  const e: ConverterError = error && typeof error === 'object' ? (error as ConverterError) : {};
  const detail = typeof e.message === 'string' ? e.message : '';
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  const make = (status: ImportFailureStatus, message: string, canRetry = false): ImportFailure => ({ status, message: `${message} ${KEPT}`, canRetry, detail });

  switch (e.code) {
    case 'needsOcr':
      return make('needs-ocr', `This looks like a scanned document${pageList(e.pages)}. OCR is not available yet, so upload a text-based version to edit it here.`);
    case 'encrypted':
      return make('encrypted', 'This file is password-protected or encrypted. Remove the password and import it again.');
    case 'malformed':
    case 'missingPart':
      return make('corrupt', 'This file looks damaged, so no text could be read from it. Try exporting or saving it again from the app that made it.');
    case 'resourceLimit':
      return make('too-complex', 'This file is too large or too deeply nested to convert on this device. Try splitting it into smaller files.');
    case 'unsupported':
      if (/unrecognized file content/i.test(detail) && SIGNATURE_EXTENSIONS.has(extension)) {
        return make('corrupt', `This file is named .${extension} but its content could not be recognized, so it may be damaged or a different kind of file. Try saving it again from the app that made it.`);
      }
      return make('unsupported', 'This file type cannot be converted on this device yet. Supported types include PDF, Word and PowerPoint documents.');
    default:
      return make('failed', 'Something went wrong while converting this file. You can try again.', true);
  }
}

/** Stored on the note as `conversionErrorCode`. */
export function importErrorCode(status: ImportFailureStatus): string {
  return status.replace(/-/g, '_');
}

/** Failures that retrying the same file cannot fix; the Retry button is hidden for these. */
export const NON_RETRYABLE_IMPORT_CODES: ReadonlySet<string> = new Set(
  (['needs-ocr', 'encrypted', 'corrupt', 'too-complex', 'too-long', 'unsupported'] as const).map(importErrorCode),
);

/** The converted text is longer than one note can hold; it is never truncated. */
export function tooLongFailure(chars: number): ImportFailure {
  return {
    status: 'too-long',
    message: `This document converts to ${chars.toLocaleString('en-US')} characters, but a note holds up to 500,000. Try importing a shorter part of it. ${KEPT}`,
    canRetry: false,
    detail: `converted length ${chars}`,
  };
}

export function cancelledFailure(): ImportFailure {
  return { status: 'cancelled', message: `Import cancelled. ${KEPT} You can retry it.`, canRetry: true, detail: 'cancelled' };
}
