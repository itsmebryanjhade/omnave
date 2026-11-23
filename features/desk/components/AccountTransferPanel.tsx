'use client';

import React, { useRef, useState } from 'react';
import { PortableImportPanel, type ImportPanelHandle } from './PortableImportPanel';
import { TransferInboxPanel } from './TransferInboxPanel';
import { TransferSendPanel } from './TransferSendPanel';
import { PILL_SECONDARY } from '@/components/ds/buttons';
import type { LocalPortableStorage } from '../storage/localStudy';

/**
 * Optional transfer through the learner's account. Everything is behind one control and makes no request until the
 * learner uses it, so the local Library stays fully offline and never contacts the cloud by itself.
 */
export function AccountTransferPanel({ portable, exported, onImported, frame = (toggle) => toggle }: {
  portable: LocalPortableStorage;
  exported: { blob: Blob; fileName: string } | null;
  onImported: () => void;
  /** Wraps the toggle, so a page can place it in its own card while the open panels take their own full-width row. */
  frame?: (toggle: React.ReactNode) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [importedId, setImportedId] = useState<string | null>(null);
  const importer = useRef<ImportPanelHandle>(null);

  return (
    <>
      {frame(
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={`${PILL_SECONDARY} max-w-full self-start whitespace-normal`}
        >
          {open ? 'Hide account transfer' : 'Send or fetch through my account'}
        </button>,
      )}
      {open && (
        <div className="grid min-w-0 gap-3 lg:col-span-2 lg:grid-cols-2">
          <TransferSendPanel exported={exported} />
          <TransferInboxPanel
            importedId={importedId}
            onDownloaded={(blob, fileName, transferId) => { setPending(transferId); setImportedId(null); void importer.current?.open(blob, fileName); }}
          />
          {/* Shows only once a downloaded package is being previewed; until then it takes no row. */}
          <div className="rounded-2xl bg-[var(--ux-canvas)] p-4 lg:col-span-2 [&:has(>section>div:only-child:empty)]:hidden">
            <PortableImportPanel
              portable={portable}
              hideChooser
              handleRef={importer}
              onImported={(result) => {
                if (!result.failed && !result.cancelled && result.notStored.length === 0) setImportedId(pending);
                onImported();
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
