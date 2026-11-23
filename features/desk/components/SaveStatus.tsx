'use client';

import React from 'react';
import { Check, CloudOff, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import type { SaveState } from '../types';
import { PILL_SECONDARY } from '@/components/ds/buttons';

interface SaveStatusProps {
  saveState: SaveState;
  errorMessage?: string | null;
  onRetry?: () => void;
  className?: string;
  savedLabel?: string;
}

export function SaveStatus({
  saveState,
  errorMessage,
  onRetry,
  className = '',
  savedLabel = 'Saved',
}: SaveStatusProps) {
  const config = {
    saved: {
      label: savedLabel,
      icon: <Check className="w-3.5 h-3.5" aria-hidden="true" />,
      style: 'rounded-full bg-[var(--ux-summary-bg)] px-3 py-1.5 text-[var(--ux-summary-ink)]',
    },
    dirty: {
      label: 'Unsaved changes',
      icon: <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />,
      style: 'text-amber-700',
    },
    saving: {
      label: 'Saving...',
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-[var(--ux-muted)]" aria-hidden="true" />,
      style: 'text-[var(--ux-muted)]',
    },
    offline: {
      label: 'Offline (draft saved locally)',
      icon: <CloudOff className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />,
      style: 'text-amber-700',
    },
    conflict: {
      label: 'Conflict detected (newer version exists)',
      icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />,
      style: 'text-rose-700',
    },
    error: {
      label: errorMessage || 'Save failed',
      icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />,
      style: 'text-rose-700',
    },
  }[saveState];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium ${config.style} ${className}`}
    >
      {config.icon}
      <span className="break-words">{config.label}</span>
      {(saveState === 'error' || saveState === 'offline' || saveState === 'conflict') && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={`${PILL_SECONDARY} ml-1 min-h-[44px] min-w-[44px] px-3 text-xs`}
          aria-label="Retry save"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
