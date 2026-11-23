export const MAX_UPLOAD_FILE_BYTES = 52_428_800;
export const SUPPORTED_UPLOAD_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
  'odt', 'ods', 'odp', 'rtf', 'epub', 'csv', 'txt', 'md',
]);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CreateUploadInput {
  idempotencyKey: string;
  fileName: string;
  fileSize: number;
  fileType: string;
}

export class UploadServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'UploadServiceError';
    this.code = code;
    this.status = status;
  }
}

export function validateUpload(input: CreateUploadInput): void {
  const extension = input.fileName.split('.').at(-1)?.toLowerCase();
  if (!UUID_REGEX.test(input.idempotencyKey)) {
    throw new UploadServiceError('INVALID_UPLOAD_KEY', 'Please select the file again and retry.');
  }
  if (!input.fileName.trim() || input.fileName.length > 255 || /[\\/]/.test(input.fileName)) {
    throw new UploadServiceError('INVALID_FILE_NAME', 'The file name is not valid.');
  }
  if (!extension || !SUPPORTED_UPLOAD_EXTENSIONS.has(extension)) {
    throw new UploadServiceError('UNSUPPORTED_FILE_TYPE', 'Choose a supported document format.');
  }
  if (!Number.isSafeInteger(input.fileSize) || input.fileSize < 1 || input.fileSize > MAX_UPLOAD_FILE_BYTES) {
    throw new UploadServiceError('FILE_SIZE_NOT_SUPPORTED', 'Choose a file smaller than 50 MiB.');
  }
  if (input.fileType.length > 255) {
    throw new UploadServiceError('INVALID_FILE_TYPE', 'The file type is not valid.');
  }
}
