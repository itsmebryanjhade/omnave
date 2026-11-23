'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { ChevronLeft, ChevronRight,Globe, HardDrive, HelpCircle, ShieldCheck, LogOut, Trash2, UserRound, LoaderCircle, FileText } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { useUserContext } from '@/context/UserContext';
import { clearOfflineStudyData } from '@/lib/offlineStorage';
import { Skeleton } from '@/components/Skeleton';
import { Chip, FOCUS_RING, IconWell, PageHeader, TableCard, TableRow } from '@/components/ds/dashboard';

type BusyAction = 'signout' | 'clear-cache' | 'delete-account' | null;

const COLUMNS = 'minmax(0,1fr)_auto';

function RowText({ title, detail, danger = false }: { title: string; detail?: string; danger?: boolean }) {
  return (
    <span className="min-w-0">
      <span className={`block text-sm font-semibold ${danger ? 'text-red-600' : 'text-[var(--ux-ink)]'}`}>{title}</span>
      {detail && <span className="block truncate text-xs text-[var(--ux-muted)]">{detail}</span>}
    </span>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const { loading, user } = useUserContext();
  const router = useRouter();
  const [busy, setBusy] = useState<BusyAction>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const signOut = async () => {
    if (busy) return;
    setBusy('signout');
    try {
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      window.location.href = '/';
    } catch (error) {
      console.error('Sign out failed:', error);
      toast('Unable to sign out. Please try again.', 'error');
      setBusy(null);
    }
  };

  const clearDownloads = async () => {
    if (busy) return;
    setBusy('clear-cache');
    try {
      await clearOfflineStudyData();
      toast('Offline study kits removed from this device.', 'success');
    } catch (error) {
      console.error('Offline data cleanup failed:', error);
      toast('Unable to clear offline study kits.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    if (busy || deleteConfirmation !== 'DELETE') return;
    setBusy('delete-account');
    try {
      const response = await fetch('/api/account', { method: 'DELETE' });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error?.message || payload?.error || 'Account deletion failed');
      }
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      await clearOfflineStudyData();
      await supabase.auth.signOut();
      window.location.href = '/';
    } catch (error) {
      console.error('Account deletion failed:', error);
      toast(error instanceof Error ? error.message : 'Unable to delete account.', 'error');
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="grid w-full gap-4 pt-4 lg:grid-cols-2" aria-hidden="true">
        {[1, 2, 3, 4].map((section) => <Skeleton key={section} className="h-40 w-full rounded-3xl" />)}
      </div>
    );
  }

  const spinner = <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />;
  const chevron = <ChevronRight className="h-4 w-4 text-[var(--ux-muted)]" aria-hidden="true" />;

  return (
    <div className="w-full space-y-6 text-[var(--ux-ink)]">
      <div className="flex items-end gap-3">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push('/profile'))}
          className={`mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] hover:bg-[var(--ux-canvas)] ${FOCUS_RING}`}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <PageHeader eyebrow="Your account" title="Settings" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TableCard label="Account" title="Account" columns={COLUMNS}>
          <TableRow>
            <span className="flex min-w-0 items-center gap-3">
              <IconWell tone="notes" size="md"><UserRound className="h-4 w-4" aria-hidden="true" /></IconWell>
              <RowText title="Signed in account" detail={user?.email || 'Omnave learner'} />
            </span>
          </TableRow>
          <TableRow>
            <span className="flex items-center gap-3">
              <IconWell tone="notes" size="md"><Globe className="h-4 w-4" aria-hidden="true" /></IconWell>
              <RowText title="Language" detail="English (US)" />
            </span>
            <Chip tone="notes">Current</Chip>
          </TableRow>
        </TableCard>

        <TableCard label="This device" title="This device" columns={COLUMNS}>
          <TableRow onClick={() => void clearDownloads()} disabled={Boolean(busy)}>
            <span className="flex items-center gap-3">
              <IconWell tone="import" size="md">{busy === 'clear-cache' ? spinner : <HardDrive className="h-4 w-4" aria-hidden="true" />}</IconWell>
              <RowText title="Clear offline study kits" detail="Downloaded cloud study kits only. Notes and cards stay." />
            </span>
            {chevron}
          </TableRow>
        </TableCard>

        <TableCard label="Support and legal" title="Support and legal" columns={COLUMNS}>
          {[
            { href: '/support', title: 'Help and support', icon: HelpCircle },
            { href: '/privacy', title: 'Privacy policy', icon: ShieldCheck },
            { href: '/terms', title: 'Terms of use', icon: FileText },
          ].map(({ href, title, icon: Icon }) => (
            <TableRow key={href} href={href}>
              <span className="flex items-center gap-3">
                <IconWell tone="summary" size="md"><Icon className="h-4 w-4" aria-hidden="true" /></IconWell>
                <RowText title={title} />
              </span>
              {chevron}
            </TableRow>
          ))}
        </TableCard>

        <TableCard label="Session and data" title="Session and data" columns={COLUMNS}>
          <TableRow onClick={() => void signOut()} disabled={Boolean(busy)}>
            <span className="flex items-center gap-3">
              <IconWell tone="notes" size="md">{busy === 'signout' ? spinner : <LogOut className="h-4 w-4" aria-hidden="true" />}</IconWell>
              <RowText title="Sign out" detail="Your notes on this device stay here" />
            </span>
            {chevron}
          </TableRow>
          <TableRow onClick={() => setDeleteOpen(true)} disabled={Boolean(busy)} tone="danger">
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 className="h-4 w-4" aria-hidden="true" /></span>
              <RowText title="Delete account" detail="Permanently removes your account and study data" danger />
            </span>
            <ChevronRight className="h-4 w-4 text-red-400" aria-hidden="true" />
          </TableRow>
        </TableCard>
      </div>

      {deleteOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setDeleteOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="delete-account-title" className="w-full max-w-md rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Trash2 className="h-5 w-5" aria-hidden="true" /></div>
            <h2 id="delete-account-title" className="m-0 text-xl font-semibold">Delete your Omnave account?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--ux-muted)]">This permanently removes your profile, study kits, generated content, quiz history, usage records, and stored files. This action cannot be undone.</p>
            <label className="mt-5 block text-xs font-semibold" htmlFor="delete-confirmation">Type DELETE to confirm</label>
            <input id="delete-confirmation" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} disabled={busy === 'delete-account'} autoComplete="off" className={`mt-2 min-h-11 w-full rounded-[14px] border border-[var(--ux-border)] px-3 text-sm ${FOCUS_RING}`} />
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => { setDeleteOpen(false); setDeleteConfirmation(''); }} disabled={Boolean(busy)} className={`min-h-11 rounded-full bg-[var(--ux-canvas)] px-5 text-sm font-semibold disabled:opacity-50 ${FOCUS_RING}`}>Cancel</button>
              <button type="button" onClick={() => void deleteAccount()} disabled={deleteConfirmation !== 'DELETE' || Boolean(busy)} className={`flex min-h-11 items-center gap-2 rounded-full bg-red-600 px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}>{busy === 'delete-account' && spinner}Delete permanently</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
