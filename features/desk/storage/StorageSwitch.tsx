import React from 'react';
import Link from 'next/link';
import type { DeskStorageMode } from './noteStorage';

// Where this Home's notes live: this device, or the account's Cloud Library.
export function StorageSwitch({ mode, compact = false }: { mode: DeskStorageMode; compact?: boolean }) {
  const link = 'inline-flex min-h-[44px] items-center rounded-full px-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6949a8]';
  return (
    <section aria-label="Where your notes live" className={compact ? '' : 'space-y-2'}>
      <nav aria-label="Note storage" className="inline-flex flex-wrap gap-1 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] p-1 text-sm">
        <Link href="/desk" prefetch={false} aria-current={mode === 'local' ? 'page' : undefined} className={`${link} ${mode === 'local' ? 'bg-[#6949a8] text-white' : 'text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)]'}`}>
          On this device
        </Link>
        <Link href="/desk?storage=hosted" prefetch={false} aria-current={mode === 'hosted' ? 'page' : undefined} className={`${link} ${mode === 'hosted' ? 'bg-[#6949a8] text-white' : 'text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)]'}`}>
          Cloud Library
        </Link>
      </nav>
      <p className={compact ? 'sr-only' : 'text-xs leading-5 text-[var(--ux-muted)]'}>
        {mode === 'local' ? 'Saved on this device. Cloud Library holds the notes in your account.' : 'Your existing account workspaces. These notes are saved to your cloud account.'}
      </p>
    </section>
  );
}
