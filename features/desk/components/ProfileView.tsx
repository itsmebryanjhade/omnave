'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Calendar, ChevronRight, FileText, HelpCircle, Layers, LifeBuoy, Settings, Shield, Sparkles, GraduationCap } from 'lucide-react';
import { useUserContext } from '@/context/UserContext';
import UpgradeModal from '@/components/UpgradeModal';
import type { UsageSummary } from '@/types/usage';
import { libraryTotals, plural, type LibraryTotals } from '../homeModel';
import { displayName, usageRows, type UsageBucketLike } from '../profileModel';
import { Card, Chip, FOCUS_RING, IconWell, PageHeader, StatCard, StatGrid, TableCard, TableRow, TONE } from '../../../components/ds/dashboard';

const USAGE_COLUMNS = 'minmax(0,1fr)_120px_120px_160px';
const LINKS = [
  { href: '/welcome', label: 'Study setup', icon: GraduationCap },
  { href: '/settings', label: 'Account and settings', icon: Settings },
  { href: '/support', label: 'Help and support', icon: LifeBuoy },
  { href: '/privacy', label: 'Privacy', icon: Shield },
] as const;

function resetLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '–' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Your account: who you are, your plan and cloud usage, and what is saved on this device. */
export function ProfileView() {
  const searchParams = useSearchParams();
  const { user } = useUserContext();
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [drafts, setDrafts] = useState<UsageBucketLike | null>(null);
  const [usageFailed, setUsageFailed] = useState(false);
  const [totals, setTotals] = useState<LibraryTotals | null>(null);
  const [attempts, setAttempts] = useState<number | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(searchParams.get('upgrade') === '1');

  // Cloud usage is part of the account page, so it is read when the page opens (signed in only).
  useEffect(() => {
    if (!user) return;
    let active = true;
    const json = (url: string) => fetch(url, { cache: 'no-store' }).then((response) => (response.ok ? response.json() : Promise.reject(response.status)));
    Promise.allSettled([json('/api/usage/summary'), json('/api/drafts/allowance')]).then(([summary, allowance]) => {
      if (!active) return;
      if (summary.status === 'fulfilled') setUsage(summary.value as UsageSummary);
      if (allowance.status === 'fulfilled') setDrafts((allowance.value as { allowance: UsageBucketLike }).allowance);
      setUsageFailed(summary.status === 'rejected' && allowance.status === 'rejected');
    });
    return () => { active = false; };
  }, [user]);

  // What this device holds, read from the local Library and study records.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { getOrCreateLocalLibraryId, openLocalNotes } = await import('../storage/localNotes');
        const notes = await openLocalNotes(await getOrCreateLocalLibraryId());
        const [entries, records] = await Promise.all([notes.library?.load() ?? [], notes.activity?.load() ?? []]);
        if (active) {
          setTotals(libraryTotals(entries));
          setAttempts(records.filter((record) => record.kind === 'quiz-attempt').length);
        }
      } catch { /* the device cards stay empty */ }
    })();
    return () => { active = false; };
  }, []);

  const name = displayName(user);
  const plan = usage?.planType ?? (user?.plan_type === 'pro' ? 'pro' : 'free');
  const joined = user?.created_at ? new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(user.created_at)) : null;
  const rows = usageRows(usage, drafts);

  return (
    <div className="w-full space-y-6 text-[var(--ux-ink)]">
      <PageHeader eyebrow="Your account" title="Profile" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--ux-brand)] text-2xl font-semibold text-white" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 truncate text-xl font-semibold">{name}</h2>
              <Chip tone="notes">{plan === 'pro' ? 'Pro plan' : 'Free plan'}</Chip>
            </div>
            {user?.email && <p className="m-0 truncate text-sm text-[var(--ux-muted)]">{user.email}</p>}
            {joined && <p className="m-0 flex items-center gap-1.5 text-xs text-[var(--ux-muted)]"><Calendar className="h-3.5 w-3.5" aria-hidden="true" />Member since {joined}</p>}
          </div>
        </Card>

        <div className={`flex flex-col justify-between gap-4 rounded-3xl p-5 ${TONE.notes}`}>
          <div className="space-y-1">
            <p className="m-0 text-xs font-semibold">Omnave Pro</p>
            <h2 className="m-0 text-lg font-semibold">{plan === 'pro' ? 'You are on Pro' : 'More room for cloud AI'}</h2>
            <p className="m-0 text-sm opacity-90">{plan === 'pro' ? 'Thank you for supporting Omnave.' : 'More cloud AI credits and bigger documents. Everything on this device stays free.'}</p>
          </div>
          <button type="button" onClick={() => setShowUpgrade(true)} className={`inline-flex min-h-11 w-max items-center gap-2 rounded-[14px] bg-[var(--ux-brand)] px-5 text-sm font-semibold text-white ${FOCUS_RING} focus-visible:ring-offset-2`}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />View plans
          </button>
        </div>
      </div>

      <StatGrid label="On this device">
        <StatCard label="Notes" icon={<FileText className="h-4 w-4" aria-hidden="true" />} tone="notes" value={totals ? totals.notes : '–'} caption={totals ? plural(totals.documents, 'document') + ' too' : 'on this device'} />
        <StatCard label="Flashcards" icon={<Layers className="h-4 w-4" aria-hidden="true" />} tone="cards" value={totals ? totals.cards : '–'} caption="cards saved here" />
        <StatCard label="Quizzes" icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />} tone="quiz" value={totals ? totals.quizzes : '–'} caption={attempts === null ? 'practice quizzes' : `${plural(attempts, 'attempt')} finished`} />
        <StatCard
          label="Cloud AI credits"
          icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          tone="summary"
          value={drafts ? `${Math.max(0, drafts.remaining)}/${drafts.limit}` : '–'}
          caption={drafts ? `left, resets ${resetLabel(drafts.resetsAt)}` : user ? 'Needs internet to check' : 'Sign in to use cloud AI'}
        />
      </StatGrid>

      <TableCard label="Cloud usage" title="Cloud usage" columns={USAGE_COLUMNS} headings={rows.length > 0 ? ['Feature', 'Used', 'Left', 'Resets'] : undefined}>
        {rows.length === 0 ? (
          <p className="m-0 border-t border-[var(--ux-border)] px-5 py-6 text-sm text-[var(--ux-muted)]">
            {!user ? 'Sign in to see your cloud usage.' : usageFailed ? 'Your cloud usage could not be loaded. Check your connection and reload.' : 'Loading your cloud usage…'}
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {rows.map((item) => (
              <li key={item.label}>
                <TableRow>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block text-xs text-[var(--ux-muted)] md:hidden">{item.left} of {item.limit} {item.unit} left, resets {resetLabel(item.resetsAt)}</span>
                  </span>
                  <span className="hidden text-sm md:block">{item.used}</span>
                  <span className="hidden text-sm font-semibold md:block">{item.left} of {item.limit}</span>
                  <span className="hidden text-sm text-[var(--ux-muted)] md:block">{resetLabel(item.resetsAt)}</span>
                </TableRow>
              </li>
            ))}
          </ul>
        )}
      </TableCard>

      <TableCard label="More" title="More" columns="minmax(0,1fr)_24px">
        <ul className="m-0 list-none p-0">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <TableRow href={href}>
                <span className="flex items-center gap-3 text-sm font-semibold">
                  <IconWell tone="notes"><Icon className="h-4 w-4" aria-hidden="true" /></IconWell>{label}
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--ux-muted)]" aria-hidden="true" />
              </TableRow>
            </li>
          ))}
        </ul>
      </TableCard>

      <UpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} />
    </div>
  );
}
