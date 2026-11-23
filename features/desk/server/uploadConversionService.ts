export const MAX_UPLOAD_FILE_BYTES = 52_428_800;

export type ConversionDiagnostic = {
  code: 'needs_ocr' | 'encrypted' | 'malformed' | 'resource_limit' | 'unsupported' | 'conversion_failed';
  message: string;
};
type Converter = (bytes: Uint8Array, fileName: string) => Promise<string>;
type Diagnose = (error: unknown) => ConversionDiagnostic;

export interface UploadSourceForConversion {
  id: string;
  user_id: string;
  source_type: string;
  conversion_status: string | null;
  original_file_name: string | null;
  original_file_path: string | null;
  original_file_size: number | string | null;
  upload_idempotency_key: string | null;
  version: number | string;
  file_metadata: unknown;
}

export interface UploadConversionRepository {
  getSource(sourceId: string, userId: string): Promise<UploadSourceForConversion | null>;
  markProcessing(source: UploadSourceForConversion): Promise<boolean>;
  download(path: string): Promise<Uint8Array>;
  complete(source: UploadSourceForConversion, markdown: string): Promise<boolean>;
  fail(source: UploadSourceForConversion, diagnostic: ConversionDiagnostic): Promise<void>;
}

export type UploadConversionResult =
  | { status: 'completed' }
  | { status: 'failed'; code: ConversionDiagnostic['code'] }
  | { status: 'missing' | 'skipped' };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TERMINAL_ANYDOC_CODES = new Set([
  'unsupported', 'needsOcr', 'needs_ocr', 'encrypted', 'malformed', 'missingPart', 'resourceLimit', 'resource_limit',
]);

function isTerminalConversionError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && typeof error.code === 'string'
    && TERMINAL_ANYDOC_CODES.has(error.code);
}

function validateSource(
  source: UploadSourceForConversion,
  userId: string,
  diagnose: Diagnose,
): ConversionDiagnostic | null {
  const fileName = source.original_file_name;
  const extension = fileName?.split('.').at(-1)?.toLowerCase();
  const size = Number(source.original_file_size);

  if (
    source.user_id !== userId
    || source.source_type !== 'upload'
    || !fileName
    || !extension
    || !UUID_REGEX.test(source.upload_idempotency_key ?? '')
    || source.original_file_path !== `${userId}/${source.upload_idempotency_key}/source.${extension}`
  ) {
    return diagnose({ code: 'malformed' });
  }

  if (!Number.isInteger(size) || size < 1 || size > MAX_UPLOAD_FILE_BYTES) {
    return diagnose({ code: 'resourceLimit' });
  }

  return null;
}

export async function processUploadedSource(
  sourceId: string,
  userId: string,
  repository: UploadConversionRepository,
  convert: Converter,
  diagnose: Diagnose,
): Promise<UploadConversionResult> {
  if (!UUID_REGEX.test(sourceId) || !UUID_REGEX.test(userId)) return { status: 'missing' };

  let source = await repository.getSource(sourceId, userId);
  if (!source || source.user_id !== userId || source.source_type !== 'upload') {
    return { status: 'missing' };
  }
  if (source.conversion_status === 'completed') return { status: 'completed' };
  if (source.conversion_status === 'failed') return { status: 'failed', code: 'conversion_failed' };
  if (Number(source.version) !== 1) return { status: 'skipped' };
  if (source.conversion_status !== 'pending' && source.conversion_status !== 'processing') {
    return { status: 'skipped' };
  }

  const invalidSource = validateSource(source, userId, diagnose);
  if (invalidSource) {
    await repository.fail(source, invalidSource);
    return { status: 'failed', code: invalidSource.code };
  }

  if (source.conversion_status === 'pending' && !(await repository.markProcessing(source))) {
    source = await repository.getSource(sourceId, userId);
    if (!source || source.user_id !== userId || source.source_type !== 'upload') {
      return { status: 'missing' };
    }
    if (source.conversion_status === 'completed') return { status: 'completed' };
    if (source.conversion_status === 'failed') return { status: 'failed', code: 'conversion_failed' };
    if (source.conversion_status !== 'processing') throw new Error('UPLOAD_CLAIM_FAILED');
  }

  try {
    const bytes = await repository.download(source.original_file_path!);
    if (bytes.byteLength !== Number(source.original_file_size)) {
      const error = new Error('malformed');
      Object.assign(error, { code: 'malformed' });
      throw error;
    }

    const markdown = await convert(bytes, source.original_file_name!);
    if (!(await repository.complete(source, markdown))) return { status: 'skipped' };
    return { status: 'completed' };
  } catch (error) {
    if (!isTerminalConversionError(error)) throw error;
    const diagnostic = diagnose(error);
    await repository.fail(source, diagnostic);
    return { status: 'failed', code: diagnostic.code };
  }
}
