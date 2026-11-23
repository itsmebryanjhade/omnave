'use client';

import { useState, type ChangeEvent } from 'react';
import { AlertCircle, ArrowLeft, FileText, Loader2 } from 'lucide-react';
import { PILL_GHOST, PILL_PRIMARY } from '@/components/ds/buttons';
import { createClient } from '@/utils/supabase/client';
import { createUploadWorkspace, retryUploadConversion, startUploadConversion } from '../client';
import { MAX_UPLOAD_FILE_BYTES, SUPPORTED_UPLOAD_EXTENSIONS } from '../uploadRules';

type SelectedUpload = { file: File; idempotencyKey: string };
type CreatedUpload = { workspaceId: string; sourceId: string; originalFilePath: string; uploaded: boolean };
const ACCEPTED_FILE_TYPES = [...SUPPORTED_UPLOAD_EXTENSIONS].map((extension) => `.${extension}`).join(',');

export function UploadMaterialPreview({ onBack, onWorkspaceCreated }: { onBack: () => void; onWorkspaceCreated: (id: string) => void }) {
  const [selected, setSelected] = useState<SelectedUpload | null>(null);
  const [created, setCreated] = useState<CreatedUpload | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const extension = file.name.split('.').at(-1)?.toLowerCase();
    if (!extension || !SUPPORTED_UPLOAD_EXTENSIONS.has(extension)) {
      setSelected(null);
      setCreated(null);
      setError('That format is not supported yet. Choose PDF, Word, PowerPoint, Excel, OpenDocument, RTF, EPUB, CSV, TXT, or Markdown.');
      return;
    }
    if (file.size < 1 || file.size > MAX_UPLOAD_FILE_BYTES) {
      setSelected(null);
      setCreated(null);
      setError('Choose a file smaller than 50 MiB.');
      return;
    }
    setSelected({ file, idempotencyKey: crypto.randomUUID() });
    setCreated(null);
    setError(null);
  }

  async function uploadAndConvert() {
    if (!selected || isWorking) return;
    setIsWorking(true);
    setError(null);
    try {
      let current = created;
      if (!current) {
        const result = await createUploadWorkspace({
          idempotencyKey: selected.idempotencyKey,
          fileName: selected.file.name,
          fileSize: selected.file.size,
          fileType: selected.file.type || 'application/octet-stream',
        });
        current = {
          workspaceId: result.workspace.id,
          sourceId: result.source.id,
          originalFilePath: result.source.originalFilePath,
          uploaded: false,
        };
        setCreated(current);
      }

      if (!current.uploaded) {
        const storage = createClient().storage.from('study_materials');
        const { error: uploadError } = await storage.upload(current.originalFilePath, selected.file, {
          upsert: false,
          contentType: selected.file.type || 'application/octet-stream',
        });
        if (uploadError) {
          const { data: existing, error: infoError } = await storage.info(current.originalFilePath);
          if (infoError || Number(existing?.size) !== selected.file.size) throw uploadError;
        }
        current = { ...current, uploaded: true };
        setCreated(current);
      }

      await startUploadConversion(current.sourceId);
      onWorkspaceCreated(current.workspaceId);
    } catch (uploadError: unknown) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed. Please try again.');
    } finally {
      setIsWorking(false);
    }
  }

  async function retryConversion() {
    if (!created?.uploaded || isWorking) return;
    setIsWorking(true);
    setError(null);
    try {
      await retryUploadConversion(created.sourceId);
      onWorkspaceCreated(created.workspaceId);
    } catch (retryError: unknown) {
      setError(retryError instanceof Error ? retryError.message : 'Could not restart conversion. Please try again.');
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        disabled={isWorking}
        className={`${PILL_GHOST} self-start px-3`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Desk
      </button>

      <section className="space-y-5 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5 sm:p-7" aria-labelledby="upload-title">
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--ux-brand)]">Study Desk · Document conversion</p>
          <h1 id="upload-title" className="text-2xl font-bold tracking-tight text-[var(--ux-ink)] sm:text-3xl">Upload material</h1>
          <p className="text-sm leading-6 text-[var(--ux-muted)]">
            Your original stays private. Omnave converts it into editable Markdown without using AI or credits.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="study-material-file" className="block text-sm font-semibold text-[var(--ux-ink)]">Choose a file</label>
          <input
            id="study-material-file"
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            onChange={handleFileChange}
            disabled={isWorking}
            className="block min-h-[44px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] text-sm text-[var(--ux-ink)] file:mr-4 file:min-h-[44px] file:border-0 file:bg-[var(--ux-canvas)] file:px-4 file:font-medium file:text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] disabled:opacity-60"
          />
          <p className="text-xs leading-5 text-[var(--ux-muted)]">
            PDF, Word, PowerPoint, Excel, OpenDocument, RTF, EPUB, CSV, TXT, and Markdown · up to 50 MiB per file. Each upload is saved as its own workspace in your Library.
          </p>
          {selected && (
            <p className="flex items-start gap-2 break-all text-sm text-[var(--ux-ink)]" aria-live="polite">
              <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Selected: {selected.file.name}
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={created?.uploaded ? retryConversion : uploadAndConvert}
            disabled={!selected || isWorking}
            className={PILL_PRIMARY}
          >
            {isWorking ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
            {isWorking ? 'Uploading and converting…' : created?.uploaded ? 'Retry conversion' : 'Upload and convert'}
          </button>
          <span className="text-xs text-[var(--ux-muted)]">No summaries, flashcards, or quizzes are created automatically.</span>
        </div>
      </section>
    </div>
  );
}
