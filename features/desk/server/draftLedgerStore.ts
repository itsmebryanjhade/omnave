import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CloudDraftError } from '#cloud-draft-rules';
import { supabaseServer } from '@/utils/supabase/server-backend';

// The credit ledger for cloud drafts, through the existing reserve_usage and settle_usage functions. It runs with the
// service role, always with the user ID of a verified session, and never logs anything.

const db = () => supabaseServer as unknown as SupabaseClient; // the new 'draft' resource is not in the generated types yet

export async function reserveDraftCredit(userId: string, key: string, nonce: string) {
  const { data, error } = await db().rpc('reserve_usage', { p_user_id: userId, p_resource: 'draft', p_units: 1, p_mutation_key: key, p_metadata: { nonce } });
  if (error) {
    if (error.message.includes('USAGE_LIMIT_EXCEEDED')) throw new CloudDraftError('CLOUD_DRAFT_LIMIT', 'You have no draft credits left this month.', 402);
    throw new Error(error.message);
  }
  const row = data as { state: string; metadata?: { nonce?: string } };
  return { state: row.state, nonce: row.metadata?.nonce ?? null };
}

export async function settleDraftCredit(userId: string, key: string, state: 'CONSUMED' | 'REFUNDED') {
  const { error } = await db().rpc('settle_usage', { p_user_id: userId, p_resource: 'draft', p_mutation_key: key, p_state: state });
  if (error) throw new Error(error.message);
}

export async function draftAllowance(userId: string): Promise<Record<string, unknown>> {
  const { data, error } = await db().rpc('get_usage_summary', { p_user_id: userId });
  if (error) throw new Error(error.message);
  return (data as { drafts: Record<string, unknown> }).drafts;
}

export const draftSweepStore = {
  async refundReservedBefore(cutoff: Date): Promise<number> {
    const { data, error } = await db().from('usage_ledger')
      .update({ state: 'REFUNDED', refunded_at: new Date().toISOString() })
      .eq('resource', 'draft').eq('state', 'RESERVED').lt('reserved_at', cutoff.toISOString())
      .select('id');
    if (error) throw new Error(error.message);
    return data?.length ?? 0;
  },
};
