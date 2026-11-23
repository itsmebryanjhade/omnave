import 'server-only';

import type { Json } from '@/types/database';
import { supabaseServer } from '@/utils/supabase/server-backend';
import type { ConversionDiagnostic } from './anydocConversion.ts';
import type { UploadConversionRepository, UploadSourceForConversion } from './uploadConversionService.ts';

const SOURCE_FIELDS = 'id,user_id,source_type,conversion_status,original_file_name,original_file_path,original_file_size,upload_idempotency_key,version,file_metadata';

function metadataWithConversion(source: UploadSourceForConversion, status: string, diagnostic?: ConversionDiagnostic): Json {
  const current = typeof source.file_metadata === 'object' && source.file_metadata !== null && !Array.isArray(source.file_metadata)
    ? source.file_metadata as Record<string, Json>
    : {};

  return {
    ...current,
    conversion: {
      status,
      errorCode: diagnostic?.code ?? null,
      message: diagnostic?.message ?? null,
    },
  };
}

export function createUploadConversionRepository(): UploadConversionRepository {
  return {
    async getSource(sourceId, userId) {
      const { data, error } = await supabaseServer
        .from('study_sources')
        .select(SOURCE_FIELDS)
        .eq('id', sourceId)
        .eq('user_id', userId)
        .maybeSingle();

      if (error) throw new Error('UPLOAD_SOURCE_LOOKUP_FAILED');
      return data as unknown as UploadSourceForConversion | null;
    },

    async markProcessing(source) {
      const { data, error } = await supabaseServer
        .from('study_sources')
        .update({
          conversion_status: 'processing',
          file_metadata: metadataWithConversion(source, 'processing'),
        })
        .eq('id', source.id)
        .eq('user_id', source.user_id)
        .eq('source_type', 'upload')
        .eq('conversion_status', 'pending')
        .eq('version', 1)
        .select('id')
        .maybeSingle();

      if (error) throw new Error('UPLOAD_STATUS_UPDATE_FAILED');
      return Boolean(data);
    },

    async download(path) {
      const { data, error } = await supabaseServer.storage.from('study_materials').download(path);
      if (error || !data) throw new Error('UPLOAD_STORAGE_READ_FAILED');
      return new Uint8Array(await data.arrayBuffer());
    },

    async complete(source, markdown) {
      const { data, error } = await supabaseServer
        .from('study_sources')
        .update({
          markdown,
          conversion_status: 'completed',
          file_metadata: metadataWithConversion(source, 'completed'),
        })
        .eq('id', source.id)
        .eq('user_id', source.user_id)
        .eq('source_type', 'upload')
        .eq('conversion_status', 'processing')
        .eq('version', Number(source.version))
        .select('id')
        .maybeSingle();

      if (error) throw new Error('UPLOAD_CONVERSION_SAVE_FAILED');
      return Boolean(data);
    },

    async fail(source, diagnostic) {
      const { error } = await supabaseServer
        .from('study_sources')
        .update({
          conversion_status: 'failed',
          file_metadata: metadataWithConversion(source, 'failed', diagnostic),
        })
        .eq('id', source.id)
        .eq('user_id', source.user_id)
        .eq('source_type', 'upload')
        .in('conversion_status', ['pending', 'processing']);

      if (error) throw new Error('UPLOAD_FAILURE_STATUS_UPDATE_FAILED');
    },
  };
}

export async function markUploadConversionFailed(
  sourceId: string,
  userId: string,
  diagnostic: ConversionDiagnostic,
): Promise<void> {
  const repository = createUploadConversionRepository();
  const source = await repository.getSource(sourceId, userId);
  if (source?.source_type === 'upload') await repository.fail(source, diagnostic);
}
