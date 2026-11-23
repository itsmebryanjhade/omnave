import type { OfflineShellStatus } from './offlineShellStatus.ts'

export interface OfflineStatusView {
  label: string
  tone: 'ready' | 'neutral' | 'warn'
}

// Only claims offline support once the shell and its assets are really stored (see PWAProvider).
export function describeOfflineStatus({ online, shell }: { online: boolean; shell: OfflineShellStatus }): OfflineStatusView {
  if (shell === 'ready') return { label: online ? 'Works offline' : 'Offline, saved on this device', tone: 'ready' }
  if (!online) return { label: 'You are offline', tone: 'warn' }
  if (shell === 'preparing') return { label: 'Getting ready for offline', tone: 'neutral' }
  return { label: 'Needs internet', tone: 'neutral' }
}

export function librarySearchHref(query: string): string {
  const q = query.trim()
  return q ? `/desk/library?q=${encodeURIComponent(q)}` : '/desk/library'
}

export function readLibraryQuery(search: string): string {
  return new URLSearchParams(search).get('q') ?? ''
}
