import { inngest } from './client';
import { convertUploadToMarkdown, getConversionDiagnostic } from '@/features/desk/server/anydocConversion';
import { processUploadedSource } from '@/features/desk/server/uploadConversionService';
import { createUploadConversionRepository, markUploadConversionFailed } from '@/features/desk/server/uploadConversionRepository';

type UploadConversionEvent = { sourceId?: string; userId?: string };
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const convertUploadedSource = inngest.createFunction(
  {
    id: 'convert-study-upload',
    triggers: [{ event: 'desk/upload.convert' }],
    singleton: { key: 'event.data.sourceId', mode: 'skip' },
    concurrency: 1,
    retries: 2,
    onFailure: async ({ event }) => {
      const original = event.data.event.data as UploadConversionEvent;
      if (!UUID_REGEX.test(original.sourceId ?? '') || !UUID_REGEX.test(original.userId ?? '')) return;
      await markUploadConversionFailed(
        original.sourceId!,
        original.userId!,
        getConversionDiagnostic(null),
      );
    },
  },
  async ({ event, step }) => {
    const { sourceId, userId } = event.data as UploadConversionEvent;
    if (!UUID_REGEX.test(sourceId ?? '') || !UUID_REGEX.test(userId ?? '')) return { status: 'missing' };

    return step.run('convert-upload-source', () =>
      processUploadedSource(
        sourceId!,
        userId!,
        createUploadConversionRepository(),
        convertUploadToMarkdown,
        getConversionDiagnostic,
      ),
    );
  },
);
