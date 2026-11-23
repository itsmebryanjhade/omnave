import { formatFromBytes, formatFromExtension, toMarkdownBytes } from '@firecrawl/anydoc';

const TEXT_EXTENSIONS = new Set(['md', 'txt']);
const SUPPORTED_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
  'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md',
]);
// Keep this aligned with the note save boundary in workspaceService.ts.
const MAX_MARKDOWN_LENGTH = 500_000;

export type ConversionDiagnostic = {
  code: 'needs_ocr' | 'encrypted' | 'malformed' | 'resource_limit' | 'unsupported' | 'conversion_failed';
  message: string;
};

const DIAGNOSTICS: Record<ConversionDiagnostic['code'], ConversionDiagnostic> = {
  needs_ocr: {
    code: 'needs_ocr',
    message: 'This file appears to contain scanned pages. OCR is not available yet.',
  },
  encrypted: {
    code: 'encrypted',
    message: 'This file is password-protected. Remove protection and try again.',
  },
  malformed: {
    code: 'malformed',
    message: 'This file is damaged or does not contain readable text.',
  },
  resource_limit: {
    code: 'resource_limit',
    message: 'This file is too complex to convert safely. Try a smaller file.',
  },
  unsupported: {
    code: 'unsupported',
    message: 'This file format is not supported. Choose a supported document instead.',
  },
  conversion_failed: {
    code: 'conversion_failed',
    message: 'We could not convert this file. The original is still available.',
  },
};

export class AnyDocConversionError extends Error {
  readonly code: ConversionDiagnostic['code'];

  constructor(code: ConversionDiagnostic['code']) {
    super(DIAGNOSTICS[code].message);
    this.name = 'AnyDocConversionError';
    this.code = code;
  }
}

export function getConversionDiagnostic(error: unknown): ConversionDiagnostic {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String(error.code)
    : '';

  if (code === 'needsOcr' || code === 'needs_ocr') return DIAGNOSTICS.needs_ocr;
  if (code === 'encrypted') return DIAGNOSTICS.encrypted;
  if (code === 'malformed' || code === 'missingPart') return DIAGNOSTICS.malformed;
  if (code === 'resourceLimit' || code === 'resource_limit' || code === 'output_too_large') {
    return DIAGNOSTICS.resource_limit;
  }
  if (code === 'unsupported' || code === 'format_mismatch') return DIAGNOSTICS.unsupported;
  return DIAGNOSTICS.conversion_failed;
}

function fail(code: ConversionDiagnostic['code']): never {
  throw new AnyDocConversionError(code);
}

function readUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return fail('malformed');
  }
}

export async function convertUploadToMarkdown(bytes: Uint8Array, fileName: string): Promise<string> {
  const extension = fileName.split('.').at(-1)?.toLowerCase();
  if (!extension || !SUPPORTED_EXTENSIONS.has(extension)) fail('unsupported');
  if (bytes.byteLength === 0) fail('malformed');

  let markdown: string;
  if (TEXT_EXTENSIONS.has(extension)) {
    markdown = readUtf8(bytes);
  } else {
    const format = formatFromExtension(extension);
    if (!format) fail('unsupported');

    if (extension === 'csv') {
      readUtf8(bytes);
    } else if (formatFromBytes(bytes) !== format) {
      fail('unsupported');
    }

    try {
      markdown = await toMarkdownBytes(bytes, format);
    } catch (error) {
      throw new AnyDocConversionError(getConversionDiagnostic(error).code);
    }
  }

  if (!markdown.trim()) fail('malformed');
  if (markdown.length > MAX_MARKDOWN_LENGTH) fail('resource_limit');
  return markdown;
}
