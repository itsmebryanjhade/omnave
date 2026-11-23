// Profile read model: account usage (cloud features) shown as plain rows. Local study numbers come from homeModel.

export interface UsageBucketLike { limit: number; consumed: number; reserved: number; remaining: number; resetsAt: string }
export interface UsageSummaryLike { generation: UsageBucketLike; pages: UsageBucketLike }
export interface UsageRow { label: string; unit: string; used: number; left: number; limit: number; resetsAt: string }

const row = (label: string, unit: string, bucket: UsageBucketLike): UsageRow => ({
  label,
  unit,
  used: bucket.consumed + bucket.reserved,
  left: Math.max(0, bucket.remaining),
  limit: bucket.limit,
  resetsAt: bucket.resetsAt,
});

/** Cloud AI credits first (the cloud feature of the new direction), then study kits and PDF pages. The tutor is not offered. */
export function usageRows(summary: UsageSummaryLike | null, drafts: UsageBucketLike | null): UsageRow[] {
  const rows: UsageRow[] = [];
  if (drafts) rows.push(row('Cloud AI flashcards', 'credits', drafts));
  if (summary) {
    rows.push(row('Study kits', 'kits', summary.generation));
    rows.push(row('PDF pages', 'pages', summary.pages));
  }
  return rows;
}

export function displayName(user: { user_metadata?: { full_name?: unknown; name?: unknown }; email?: string | null } | null): string {
  const named = user?.user_metadata?.full_name || user?.user_metadata?.name;
  if (named) return String(named);
  const local = user?.email?.split('@')[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : 'Learner';
}
