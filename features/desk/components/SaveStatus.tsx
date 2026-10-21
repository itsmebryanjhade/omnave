'use client';

import React from 'react';
import { Check, CloudOff, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import type { SaveState } from '../types';

interface SaveStatusProps {
  saveState: SaveState;
  errorMessage?: string | null;
  onRetry?: () => void;
  className?: string;
}

export function SaveStatus({
  saveState,
  errorMessage,
  onRetry,
  className = '',
}: SaveStatusProps) {
  const config = {
    saved: {
      label: 'Saved',
      icon: <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />,
      style: 'text-neutral-500 dark:text-neutral-400',
    },
    dirty: {
      label: 'Unsaved changes',
      icon: <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />,
      style: 'text-amber-600 dark:text-amber-400',
    },
    saving: {
      label: 'Saving...',
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-500" aria-hidden="true" />,
      style: 'text-neutral-500 dark:text-neutral-400',
    },
    offline: {
      label: 'Offline (draft saved locally)',
      icon: <CloudOff className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />,
      style: 'text-amber-600 dark:text-amber-400',
    },
    conflict: {
      label: 'Conflict detected (newer version exists)',
      icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />,
      style: 'text-rose-600 dark:text-rose-400',
    },
    error: {
      label: errorMessage || 'Save failed',
      icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />,
      style: 'text-rose-600 dark:text-rose-400',
    },
  }[saveState];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${config.style} ${className}`}
    >
      {config.icon}
      <span>{config.label}</span>
      {(saveState === 'error' || saveState === 'offline' || saveState === 'conflict') && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          aria-label="Retry save"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
